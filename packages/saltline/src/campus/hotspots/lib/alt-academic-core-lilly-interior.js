// Lilly Hall of Life Sciences: lazy interior (academic-core alt team, interiors phase; W2 rebuild 7 Dec 2026).
// Frame: createInterior origin [-325.1, 397.2] (the centre door bay's glass plane in the limestone frame), yaw 0: local x =
// world x + 325.1, local +z = world south (into the building), y 0 = the stair landing / ground floor (world 1.4).
// Layout from the LILY first-floor plan (room numbers and dimensions; the plan itself is internal and not in the repo) and
// the lobby photographs (reference/hifi-v2/interiors/lilly, layout-spec.md says what is photo-based and what is inferred):
//   1H03 vestibule behind the five limestone bays (outer doors in the centre bay open), the aluminium storefront;
//   1D01 lobby (27 x 12 m): beige tile with a brass grid and a green/cream checker band, four chamfered verde-marble
//     columns, the cove-lit bulkhead over the storefront, the walnut south wall with the Wolter mural over a marble dado,
//     MillerKnoll-style study benches, glass screens to the two stair halls (1S06 west, 1S01 east);
//   the west corridor (46 m, rooms 1407-1436), the east corridor (rooms 1101-1136, 1403) and LILY 1105, the tiered lecture
//     hall (12 curved table tiers in two banks, three aisles, split-face block, a dark acoustic ceiling, whiteboards).
// Textures (6): a 1024 canvas sheet (floors, ceilings, block, cork, contact shadow, 4 x 4 slots), a 1024 canvas atlas
// (signs, flyers, boards), int-marble / int-walnut / int-mural (public/campus/hifi/lilly) and the shared univ oak.
// Sliced: lillyPlan is a generator that yields between rooms (runPlan); the materials are lazy (interior.warm paints them).
// The hall's chairs are one InstancedMesh (lillySeats) from the seat list [x, y, z, yaw] the mesh pass returns.
import { InstancedMesh, Matrix4 } from 'three';
import { Buf, std } from './common.js';
import { ctex, cv, hasDOM, T } from './g3-southwest-kit.js';

/** plan constants (local metres; y from the ground floor) */
export const LLI = {
  BAYS: [-8.08, -4.04, 0, 4.04, 8.08],
  BW: 1.1,
  DTOP: 2.32,
  OTOP: 2.9,
  VX: 10.2,
  VZ: 0.15,
  SF: 2.8,
  VC: 3.0,
  SDW: 0.9, // vestibule, storefront line, vestibule ceiling, storefront door half width
  LX0: -13.9,
  LX1: 13.2,
  LZ1: 14.6,
  LC: 3.6,
  CZ: 5.4,
  LCI: 3.25, // lobby, cove ceiling to CZ, inner ceiling
  WX0: -60,
  WZ0: 9.95,
  WZ1: 12.85,
  WD0: 10.3,
  WD1: 12.2, // west corridor, its lobby door
  SX0: -13.3,
  SX1: -9.2,
  SZ1: 22, // south-west stub
  EX1: 18.9,
  EZ0: 9.8,
  EZ1: 12.7, // east passage
  KX0: 9.3,
  KX1: 14.7,
  KZ1: 40, // east corridor
  PZ0: 34.9,
  PZ1: 37.5, // passage to 1105
  HX0: 19.94,
  HX1: 35.3,
  HZ0: 21.75,
  HZ1: 39.7,
  HC: 7.0, // LILY 1105
  CC: 2.9, // corridor ceilings
  TC: [28.1, 73.7],
  R0: 38.9,
  TD: 1.05,
  NT: 12, // tiers: arc centre, first radius, depth, count
};
/** tier k: radius of its front (riser) edge and its top */
export const llTierR = (k) => LLI.R0 + LLI.TD * k;
export const llTierTop = (k) => (k < 6 ? 0.16 * (k + 1) : 0.96 + 0.32 * (k - 5));
/** rooms the player can stand in (local [x0, z0, x1, z1, ceiling]): lilly.js cuts its solids and sets interior boxes */
export const LL_ROOMS = [
  [-10.2, 0.15, 10.2, 2.8, 3.0], // 1H03 vestibule
  [-13.9, 2.8, 13.2, 15.5, 3.6], // 1D01 lobby
  [-60, 9.95, -13.9, 12.85, 2.9], // west corridor
  [-39.5, 8.45, -38.3, 9.95, 2.9], // the 1418 recess
  [-13.3, 14.6, -9.2, 22, 2.9], // south-west stub
  [13.2, 9.8, 18.9, 12.7, 2.9], // east passage
  [9.3, 12.7, 14.7, 40, 2.9], // east corridor
  [14.7, 34.9, 19.94, 37.5, 2.9], // passage to 1105
  [19.94, 21.75, 35.3, 39.7, 7.0], // LILY 1105
];

const rect = (x0, z0, x1, z1) => [
  [Math.min(x0, x1), Math.min(z0, z1)],
  [Math.max(x0, x1), Math.min(z0, z1)],
  [Math.max(x0, x1), Math.max(z0, z1)],
  [Math.min(x0, x1), Math.max(z0, z1)],
];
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

// ---- the sheet: 4 x 4 slots of 256 px (240 px tile + 8 px wrapped gutters), one canvas for every tiled surface ----
const SH = 1024,
  SL = 256,
  ST = 240,
  SG = 8;
/** slot index -> tile period (metres) */
export const LL_SLOTS = {
  tileF: [0, 1.22],
  chk: [1, 1.22],
  vct: [2, 1.22],
  conc: [3, 1.5],
  layIn: [4, 1.2],
  acD: [5, 1.2],
  plaster: [6, 1.5],
  sfb: [7, 0.8],
  cork: [8, 0.5],
  ao: [9, 1],
  terr: [10, 2.0],
};
// specks batched into one path (one fill) per colour x 4 opacity steps: the sheet paints within the warm-item budget
const speck = (g, r, n, w, h, cols, a0, a1, s = 2, x0 = 0, y0 = 0) => {
  const nb = cols.length * 4,
    per = Math.ceil(n / nb);
  for (let b = 0; b < nb; b++) {
    g.fillStyle = `rgba(${cols[b % cols.length]},${(a0 + ((Math.floor(b / cols.length) + 0.5) / 4) * (a1 - a0)).toFixed(3)})`;
    g.beginPath();
    for (let k = 0; k < per; k++) g.rect(x0 + r() * w, y0 + r() * h, 1 + r() * s, 1 + r() * s);
    g.fill();
  }
};
const TILES = {
  tileF(g, r) {
    // the lobby's beige tile (photos: 2 x 2 per brass-gridded 1.22 m cell, faint mottling, polished)
    g.fillStyle = '#d8c6a0';
    g.fillRect(0, 0, ST, ST);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        g.fillStyle = ['#dccaa6', '#d4c19b', '#dac7a2', '#d1bf99'][i + 2 * j];
        g.fillRect(i * 120 + 1, j * 120 + 1, 118, 118);
      }
    speck(g, r, 900, ST, ST, ['160,130,90', '240,228,204'], 0.06, 0.16, 3);
    g.fillStyle = 'rgba(150,126,92,0.5)';
    g.fillRect(119, 0, 2, ST);
    g.fillRect(0, 119, ST, 2);
    g.fillStyle = '#8a6236';
    g.fillRect(0, 0, ST, 4);
    g.fillRect(0, 0, 4, ST);
  },
  chk(g, r) {
    // the checker band: 0.61 m green and cream squares
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        g.fillStyle = (i + j) % 2 ? '#3f7a62' : '#e2d5b4';
        g.fillRect(i * 120, j * 120, 120, 120);
      }
    speck(g, r, 700, ST, ST, ['30,60,46', '250,244,228'], 0.06, 0.16, 2);
    g.fillStyle = 'rgba(70,60,44,0.35)';
    g.fillRect(0, 0, ST, 1);
    g.fillRect(0, 0, 1, ST);
    g.fillRect(119, 0, 1, ST);
    g.fillRect(0, 119, ST, 1);
  },
  vct(g, r) {
    // 12-inch VCT, two tones checkered with speckle, 4 x 4 per 1.22 m
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        g.fillStyle = (i + j) % 2 ? '#b9b09d' : '#d2cab8';
        g.fillRect(i * 60, j * 60, 60, 60);
      }
    speck(g, r, 1800, ST, ST, ['120,110,92', '240,234,220'], 0.14, 0.3, 1.6);
    g.fillStyle = 'rgba(90,84,72,0.3)';
    for (let k = 0; k < 4; k++) {
      g.fillRect(k * 60, 0, 1, ST);
      g.fillRect(0, k * 60, ST, 1);
    }
  },
  conc(g, r) {
    g.fillStyle = '#8f8a82';
    g.fillRect(0, 0, ST, ST);
    speck(g, r, 2600, ST, ST, ['60,56,50', '200,194,184'], 0.08, 0.22, 2);
  },
  layIn(g, r) {
    // 2 x 4 ft fissured lay-in in a white tee grid (two tiles per 1.2 m)
    g.fillStyle = '#ecebe6';
    g.fillRect(0, 0, ST, ST);
    speck(g, r, 2200, ST, ST, ['110,108,100'], 0.08, 0.26, 2);
    g.fillStyle = '#d6d5cf';
    g.fillRect(0, 0, 4, ST);
    g.fillRect(120, 0, 4, ST);
    g.fillRect(0, 0, ST, 4);
    g.fillStyle = '#f8f8f5';
    g.fillRect(1, 0, 2, ST);
    g.fillRect(121, 0, 2, ST);
    g.fillRect(0, 1, ST, 2);
  },
  acD(g, r) {
    // 1105's dark acoustic ceiling (i01)
    g.fillStyle = '#3e342b';
    g.fillRect(0, 0, ST, ST);
    speck(g, r, 2000, ST, ST, ['20,16,12', '96,82,66'], 0.12, 0.32, 2);
    g.fillStyle = '#1e1a16';
    g.fillRect(0, 0, 5, ST);
    g.fillRect(120, 0, 5, ST);
    g.fillRect(0, 0, ST, 5);
    g.fillRect(0, 120, ST, 5);
  },
  plaster(g, r) {
    // the lobby's sand-finish plaster ceiling (ow-lobby-2)
    g.fillStyle = '#ebe5d8';
    g.fillRect(0, 0, ST, ST);
    speck(g, r, 5200, ST, ST, ['150,140,120', '255,252,244'], 0.08, 0.26, 2.2);
  },
  sfb(g, r) {
    // split-face block 0.4 x 0.2 m in running bond (0.8 m period = 2 blocks, 4 courses): grey-buff fractured faces, each
    // block a cluster of lit / shadowed facets, a lit top arris and a shadowed underside, recessed dark joints (i03)
    g.fillStyle = '#5e574c';
    g.fillRect(0, 0, ST, ST);
    const T = ['168,154,130', '158,146,123', '178,165,141', '149,138,118'];
    for (let j = 0; j < 4; j++)
      for (let i = -1; i < 3; i++) {
        const x = i * 120 + (j % 2 ? 60 : 0),
          y = j * 60,
          base = T[Math.floor(r() * T.length)];
        g.fillStyle = `rgb(${base})`;
        g.fillRect(x + 3, y + 3, 114, 54);
        for (let k = 0; k < 14; k++) {
          // facets: irregular light / dark polygons across the face
          const cx = x + 6 + r() * 108,
            cy = y + 6 + r() * 48,
            rr = 6 + r() * 16,
            lit = r() < 0.5;
          g.fillStyle = lit
            ? `rgba(238,226,204,${(0.1 + r() * 0.14).toFixed(3)})`
            : `rgba(48,40,30,${(0.1 + r() * 0.16).toFixed(3)})`;
          g.beginPath();
          for (let v = 0; v < 5; v++) {
            const an = (v / 5) * Math.PI * 2 + r() * 0.9,
              rad = rr * (0.5 + r() * 0.7),
              px = Math.min(x + 117, Math.max(x + 3, cx + Math.cos(an) * rad)),
              py = Math.min(y + 57, Math.max(y + 3, cy + Math.sin(an) * rad * 0.7));
            if (v) g.lineTo(px, py);
            else g.moveTo(px, py);
          }
          g.closePath();
          g.fill();
        }
        g.fillStyle = 'rgba(244,234,214,0.35)';
        g.fillRect(x + 3, y + 3, 114, 3);
        g.fillStyle = 'rgba(30,26,20,0.38)';
        g.fillRect(x + 3, y + 52, 114, 5);
        g.fillStyle = 'rgba(30,26,20,0.18)';
        g.fillRect(x + 113, y + 3, 4, 54);
        speck(g, r, 260, 112, 52, ['52,42,30', '246,236,214'], 0.12, 0.34, 3, x + 3, y + 3);
      }
  },
  cork(g, r) {
    g.fillStyle = '#b48a5a';
    g.fillRect(0, 0, ST, ST);
    speck(g, r, 2400, ST, ST, ['90,60,30', '220,180,130'], 0.3, 0.4, 2);
  },
  ao(g) {
    // contact-shadow ramp: dark at the bottom of the slot (b = 0), clear at the top
    g.clearRect(0, 0, ST, ST);
    const gr = g.createLinearGradient(0, ST, 0, 0);
    gr.addColorStop(0, 'rgba(18,18,22,0.45)');
    gr.addColorStop(0.35, 'rgba(18,18,22,0.16)');
    gr.addColorStop(1, 'rgba(18,18,22,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, ST, ST);
  },
  terr(g, r) {
    // stair-hall terrazzo with chips and a brass strip on the 2 m grid
    g.fillStyle = '#c9c0b0';
    g.fillRect(0, 0, ST, ST);
    const P = ['#efe9de', '#a89f90', '#7d7466', '#e2d6bf', '#5e5a54', '#9a8a70'];
    for (const col of P) {
      g.fillStyle = col;
      g.beginPath();
      for (let k = 0; k < 400; k++) {
        const s = 1 + r() * 3;
        g.rect(r() * ST, r() * ST, s, s * (0.6 + r() * 0.8));
      }
      g.fill();
    }
    g.fillStyle = '#9a7a44';
    g.fillRect(0, 0, ST, 2);
    g.fillRect(0, 0, 2, ST);
  },
};
function sheetCanvas() {
  const c = cv(SH, SH),
    g = c.getContext('2d'),
    t = cv(ST, ST),
    tg = t.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, SH, SH);
  for (const [name, [s]] of Object.entries(LL_SLOTS)) {
    tg.clearRect(0, 0, ST, ST);
    TILES[name](tg, rng(131 + s * 17));
    const x = (s % 4) * SL + SG,
      y = Math.floor(s / 4) * SL + SG;
    if (name === 'ao') {
      g.clearRect(x - SG, y - SG, SL, SL);
      g.drawImage(t, x, y);
      g.drawImage(t, 0, 0, ST, 1, x, y + ST, ST, SG);
      continue;
    }
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        // wrapped copies fill the gutters (mip bleed stays in-pattern)
        g.save();
        g.beginPath();
        g.rect(x - SG, y - SG, SL, SL);
        g.clip();
        g.drawImage(t, x + i * ST, y + j * ST);
        g.restore();
      }
  }
  return c;
}
let SHEET = null,
  ATLAS = null;
const sheetTex = () => (SHEET ??= ctex(sheetCanvas()));
/** slot uv: a, b in 0..1 across the tile (b up) */
const slotUV = (s, a, b) => {
  const cx = (s % 4) * SL + SG,
    cy = Math.floor(s / 4) * SL + SG;
  return [(cx + a * ST) / SH, 1 - (cy + (1 - b) * ST) / SH];
};

// ---- the atlas: one 1024 canvas for everything printed (signs, directory, flyers, boards, the slide) ----
const AT = 1024;
export const LL_ATLAS = {
  frieze: [0, 0, 1024, 128],
  directory: [0, 128, 320, 256],
  tv: [320, 128, 320, 180],
  elev: [640, 128, 384, 96],
  exit: [640, 224, 128, 54],
  flyer: (i) => [(i % 8) * 128, 384, 128, 192],
  roomSign: (k) => [(k % 8) * 128, 576 + Math.floor(k / 8) * 64, 128, 64],
  board: [0, 832, 512, 192],
  screen: [512, 832, 341, 192],
};
/** room-number signs in atlas order (numbers only: the plan's occupants stay out) */
export const LL_SIGNS = [
  '1105',
  '1104',
  '1101',
  '1102',
  '1103',
  '1132',
  '1135',
  '1136',
  '1403',
  '1404',
  '1405',
  '1407',
  '1409',
  '1410',
  '1411',
  '1412',
  '1413',
  '1418',
  '1421',
  '1423',
  '1425',
  '1426',
  '1428',
  '1430',
  '1432',
  '1436',
  'STAIR',
  'ELEV',
];
const sign = (t) => Math.max(0, LL_SIGNS.indexOf(t));
function atlasCanvas() {
  const c = cv(AT, AT),
    g = c.getContext('2d'),
    F = 'Arial, Helvetica, sans-serif',
    r = rng(211);
  g.fillStyle = '#2a2e34';
  g.fillRect(0, 0, AT, AT);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  {
    // frieze over the stair screens: pale stone with incised capitals (ow-lobby-2 shows a lettered band; the text is inferred)
    const [x, y, w, h] = LL_ATLAS.frieze;
    g.fillStyle = '#d9d2c2';
    g.fillRect(x, y, w, h);
    speck(g, r, 3000, w, h, ['150,140,120', '250,246,236'], 0.06, 0.2, 2);
    g.fillStyle = 'rgba(80,70,56,0.35)';
    g.fillRect(x, y + 6, w, 2);
    g.fillRect(x, y + h - 8, w, 2);
    g.fillStyle = '#5e5546';
    g.font = 'bold 50px Georgia, "Times New Roman", serif';
    g.fillText('LILLY HALL OF LIFE SCIENCES', x + w / 2, y + h / 2 + 3);
  }
  {
    // directory board
    const [x, y, w, h] = LL_ATLAS.directory;
    g.fillStyle = '#1c2026';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#cfb991';
    g.fillRect(x, y, w, 30);
    g.fillStyle = '#1c2026';
    g.font = `bold 17px ${F}`;
    g.fillText('LILLY HALL  DIRECTORY', x + w / 2, y + 16);
    g.textAlign = 'left';
    [
      ['Ground floor', 1],
      ['  Lecture hall 1105', 0],
      ['  Rooms 1101 - 1136  (east)', 0],
      ['  Rooms 1403 - 1436  (west)', 0],
      ['Biological Sciences', 1],
      ['Botany & Plant Pathology', 1],
      ['Agronomy', 1],
      ['Stairs / elevator', 1],
      ['  West hall, east hall', 0],
    ].forEach(([t, b], i) => {
      g.fillStyle = b ? '#cfb991' : '#e8e6e0';
      g.font = `${b ? 'bold ' : ''}15px ${F}`;
      g.fillText(t, x + 18, y + 54 + i * 21);
    });
    g.textAlign = 'center';
  }
  {
    // TV slide
    const [x, y, w, h] = LL_ATLAS.tv,
      gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#10241a');
    gr.addColorStop(1, '#244a36');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#cfb991';
    g.fillRect(x, y + 50, w, 4);
    g.fillStyle = '#ffffff';
    g.font = `bold 24px ${F}`;
    g.fillText('Welcome to Lilly Hall', x + w / 2, y + 26);
    g.font = `15px ${F}`;
    g.fillStyle = '#e8f4ee';
    [
      'Biology seminar  Fri 3:30 PM  LILY 1105',
      'BIOL 11000 help room  Mon-Thu 6-9 PM',
      'Undergraduate research fair',
    ].forEach((t, i) => {
      g.fillText(t, x + w / 2, y + 84 + i * 28);
    });
  }
  {
    // ELEVATOR sign
    const [x, y, w, h] = LL_ATLAS.elev;
    g.fillStyle = '#23262b';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#f2efe6';
    g.font = `bold 44px ${F}`;
    g.fillText('ELEVATOR  \u2190', x + w / 2, y + h / 2 + 2);
  }
  {
    // EXIT
    const [x, y, w, h] = LL_ATLAS.exit;
    g.fillStyle = '#140c0c';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#5a1e1e';
    g.lineWidth = 3;
    g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    g.fillStyle = '#ff4a3a';
    g.font = `bold 34px ${F}`;
    g.fillText('EXIT', x + w / 2, y + h / 2 + 2);
  }
  const FL = [
    ['BIOLOGY', 'SEMINAR', '#2f6a3a', '#ffffff'],
    ['BIOL 11000', 'HELP ROOM', '#24489a', '#ffffff'],
    ['PLANT', 'SALE', '#9cc83c', '#1a2a10'],
    ['RESEARCH', 'POSTERS', '#c8302a', '#fff4e0'],
    ['PRE-MED', 'CLUB', '#6a3a7a', '#ffffff'],
    ['GREEN-', 'HOUSE TOUR', '#3a8a5a', '#ffffff'],
    ['LAB TA', 'WANTED', '#cfb991', '#1a1a1a'],
    ['GENETICS', 'TALK', '#e87a2a', '#ffffff'],
  ];
  FL.forEach(([a, b, bg, fg], i) => {
    const [x, y, w, h] = LL_ATLAS.flyer(i);
    g.fillStyle = '#f4f2ec';
    g.fillRect(x + 4, y + 4, w - 8, h - 8);
    g.fillStyle = bg;
    g.fillRect(x + 10, y + 10, w - 20, 84);
    g.fillStyle = fg;
    g.font = `bold ${a.length > 8 ? 15 : 20}px ${F}`;
    g.fillText(a, x + w / 2, y + 38);
    g.font = `bold ${b.length > 8 ? 15 : 22}px ${F}`;
    g.fillText(b, x + w / 2, y + 70);
    g.fillStyle = '#4a4e56';
    for (let k = 0; k < 5; k++)
      g.fillRect(x + 18, y + 108 + k * 12, (w - 36) * (0.55 + ((i * 7 + k * 3) % 5) * 0.09), 4);
    g.fillStyle = '#9a9c9e';
    for (let k = 0; k < 6; k++) g.fillRect(x + 12 + k * 18, y + h - 26, 9, 16);
  });
  LL_SIGNS.forEach((t, k) => {
    const [x, y, w, h] = LL_ATLAS.roomSign(k);
    g.fillStyle = '#3a3e44';
    g.fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle = '#cfb991';
    g.fillRect(x + 2, y + h - 12, w - 4, 4);
    g.fillStyle = '#ffffff';
    g.font = `bold ${t.length > 4 ? 24 : 30}px ${F}`;
    g.fillText(t, x + w / 2, y + 26);
  });
  {
    // whiteboard
    const [x, y, w, h] = LL_ATLAS.board;
    g.fillStyle = '#f7f7f4';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(120,130,150,0.08)';
    for (let k = 0; k < 9; k++) g.fillRect(x + 24 + k * 50, y + 30 + (k % 3) * 46, 80, 22);
    g.textAlign = 'left';
    g.font = '21px "Comic Sans MS", "Marker Felt", Arial, sans-serif';
    g.fillStyle = '#1f3c8a';
    g.fillText('BIOL 11000  -  Week 9', x + 20, y + 30);
    g.fillStyle = '#222';
    g.fillText('Glycolysis -> Krebs cycle -> ETC', x + 20, y + 74);
    g.fillText('~ 32 ATP per glucose', x + 46, y + 104);
    g.fillStyle = '#b02a2a';
    g.fillText('Exam 2: Thursday, 8 PM', x + 20, y + 146);
    g.fillStyle = '#1f6a3a';
    g.fillText('Lab report due Fri', x + 20, y + 176);
    g.textAlign = 'center';
  }
  {
    // projection slide
    const [x, y, w, h] = LL_ATLAS.screen;
    g.fillStyle = '#f6f4ee';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#1a1a1a';
    g.fillRect(x, y, w, 34);
    g.fillStyle = '#cfb991';
    g.fillRect(x, y + 34, w, 4);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = `bold 15px ${F}`;
    g.fillText('BIOL 11000  Fundamentals of Biology', x + 12, y + 18);
    g.fillStyle = '#1e2a3a';
    g.font = `bold 16px ${F}`;
    g.fillText('Cellular respiration', x + 12, y + 60);
    g.fillStyle = '#3a4250';
    g.font = `13px ${F}`;
    [
      '\u2022 Glycolysis',
      '\u2022 Pyruvate oxidation',
      '\u2022 Citric acid cycle',
      '\u2022 Oxidative phosphorylation',
    ].forEach((t, i) => {
      g.fillText(t, x + 18, y + 88 + i * 22);
    });
    g.strokeStyle = '#2f6a3a';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(x + 270, y + 120, 50, 30, 0, 0, Math.PI * 2);
    g.stroke();
    g.textAlign = 'center';
  }
  return c;
}
const atlasTex = () => (ATLAS ??= ctex(atlasCanvas()));

const lazyMats = (defs) => {
  const o = {},
    c = {};
  for (const k of Object.keys(defs))
    Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
};
/** interior materials (lazy: each property builds its material, and the shared canvases, on first read: interior.warm) */
export function lillyInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => {
    const s = std({ color, roughness, ...o });
    s.userData.interior = true;
    s.userData.lampLit = true;
    return s;
  };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const withMap = (s, t, rx = 1, ry = rx) => {
    if (t) {
      s.map = t;
      if (rx !== 1 || ry !== 1) t.repeat.set(rx, ry);
    }
    return s;
  };
  const sheet = (base, rough, o = {}) => {
    const t = hasDOM ? sheetTex() : null;
    return withMap(m(t ? 0xffffff : base, rough, o), t);
  };
  const atlas = (ei) => {
    const t = hasDOM ? atlasTex() : null;
    const s = m(
      t ? 0xffffff : 0x2a2e34,
      0.6,
      t ? { emissive: 0xffffff, emissiveIntensity: ei, emissiveMap: t } : {},
    );
    return withMap(s, t);
  };
  const file = (url, base, rough, o = {}, rep = 1) => {
    const t = hasDOM ? T(url) : null;
    return withMap(m(t ? 0xffffff : base, rough, o), t, rep);
  };
  const paint = { emissive: 0xfff2e2, emissiveIntensity: 0.08, envMapIntensity: 0.06 };
  return lazyMats({
    floorS: () => sheet(0xd2c19c, 0.32, { envMapIntensity: 0.5 }), // polished tile / VCT / terrazzo / concrete
    ceilS: () =>
      sheet(0xebe5d8, 0.92, {
        emissive: 0xfff2e2,
        emissiveIntensity: 0.26, // warm cream plaster in the photos, not the grey the downlights alone leave
        emissiveMap: hasDOM ? sheetTex() : null,
        envMapIntensity: 0.05,
      }),
    wallS: () => sheet(0xc0a982, 0.92, { envMapIntensity: 0.06 }), // split-face block, cork
    aoS: () => {
      const s = sheet(0x000000, 1, {
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      if (!s.map) s.opacity = 0.2;
      return s;
    },
    marble: () =>
      file('hifi/lilly/int-marble.jpg', 0x24332c, 0.22, { envMapIntensity: 0.7 }, 1 / 1.4),
    walnut: () =>
      file('hifi/lilly/int-walnut.jpg', 0x7a4a26, 0.45, { envMapIntensity: 0.35 }, 1 / 1.6),
    mural: () => {
      // bright white aluminium in ow-lobby-0: low metalness (the dim env map turned it blue-grey) plus a little self-light
      const s = file('hifi/lilly/int-mural.png', 0xf4f2ec, 0.4, {
        metalness: 0.1,
        emissive: 0xffffff,
        emissiveIntensity: 0.22,
        alphaTest: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      if (!s.map) s.visible = false;
      else s.emissiveMap = s.map;
      return s;
    },
    oak: () => file('hifi/univ/oak.jpg', 0xb98a52, 0.5, {}, 1 / 1.2),
    atlas: () => atlas(0.14),
    screenL: () => atlas(0.75), // TV, slide and EXIT signs: the same atlas, self-lit
    wall: () => m(0xeee3c8, 0.9, paint),
    dark: () => m(0x1e2226, 0.6),
    steel: () => m(0xb8bcc0, 0.35, { metalness: 0.7 }),
    day: () => emi(0xdfe6ea, 0.72),
    vis: () => m(0x2c353b, 0.12, { metalness: 0.3, envMapIntensity: 0.8 }),
    lightS: () => emi(0xfff6e8, 1.5),
    laminate: () => m(0xe4dccb, 0.45),
    white: () => m(0xf2f1ec, 0.5),
    uph: () => m(0x8d8a86, 0.95),
    leaf: () => m(0x3f6a2c, 0.8),
    chairV: () => m(0xffffff, 0.6, { vertexColors: true }),
  });
}

/**
 * The whole interior on kit K (createInterior with origin [-325.1, 397.2], yaw 0, baseY 1.4). dry: colliders, lights and
 * nav only (the eager pass in lilly.js); otherwise geometry only (the lazy build), returning { seats } (local [x, y, z, yaw]
 * chairs for lillySeats). A generator: it yields between rooms.
 */
export function* lillyPlan(K, dry = false) {
  const L = LLI,
    {
      BAYS,
      BW,
      DTOP,
      OTOP,
      VX,
      SF,
      VC,
      SDW,
      LX0,
      LX1,
      LZ1,
      LC,
      CZ,
      LCI,
      WX0,
      WZ0,
      WZ1,
      WD0,
      WD1,
      SX0,
      SX1,
      SZ1,
      EX1,
      EZ0,
      EZ1,
      KX0,
      KX1,
      KZ1,
      PZ0,
      PZ1,
      HX0,
      HX1,
      HZ0,
      HZ1,
      HC,
      CC,
    } = L;
  const B = (k) => K.buf(k);
  const qn = (k, a, b, c, d, n, uvs) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs);
    else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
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
  const rb = (k, cx, cy, cz, sx, sy, sz, ry) => {
    if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry);
  };
  const col = (x0, z0, x1, z1, y0, y1, o = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, o);
  const pan = (
    k,
    cx,
    cy,
    cz,
    w,
    h,
    n,
    uv = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  ) => {
    const r = [n[2], 0, -n[0]],
      hw = w / 2,
      hh = h / 2,
      P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, uv);
  };
  const cellUV = ([x, y, cw, chh]) => {
    const u0 = x / AT,
      u1 = (x + cw) / AT,
      v1 = 1 - y / AT,
      v0 = 1 - (y + chh) / AT;
    return [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];
  };
  const cell = (cx, cy, cz, w, h, n, c, k = 'atlas') => pan(k, cx, cy, cz, w, h, n, cellUV(c));
  // sheet quad: origin o, unit axes U, V, size w x h, split on the slot's period so each piece maps inside its slot
  const cuts = (len, off, p) => {
    const out = [0];
    for (let t = (Math.floor(off / p + 1e-6) + 1) * p - off; t < len - 1e-4; t += p) out.push(t);
    out.push(len);
    return out;
  };
  const tq = (k, name, o, U, V, w, h, n, ou = 0, ov = 0) => {
    if (dry || w <= 1e-4 || h <= 1e-4) return;
    const [s, p] = LL_SLOTS[name],
      A = cuts(w, ou, p),
      Bs = cuts(h, ov, p);
    const P = (a, b) => [
      o[0] + U[0] * a + V[0] * b,
      o[1] + U[1] * a + V[1] * b,
      o[2] + U[2] * a + V[2] * b,
    ];
    for (let i = 0; i + 1 < A.length; i++)
      for (let j = 0; j + 1 < Bs.length; j++) {
        const a0 = A[i],
          a1 = A[i + 1],
          b0 = Bs[j],
          b1 = Bs[j + 1];
        const fa = Math.floor((ou + (a0 + a1) / 2) / p),
          fb = Math.floor((ov + (b0 + b1) / 2) / p);
        const u0 = (ou + a0) / p - fa,
          u1 = (ou + a1) / p - fa,
          v0 = (ov + b0) / p - fb,
          v1 = (ov + b1) / p - fb;
        qn(k, P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1), n, [
          slotUV(s, u0, v0),
          slotUV(s, u1, v0),
          slotUV(s, u1, v1),
          slotUV(s, u0, v1),
        ]);
      }
  };
  // floor / ceiling rect on the sheet (ph: the pattern's phase origin, so neighbouring rects line up)
  const fl = (name, x0, z0, x1, z1, y = 0, ph = [0, 0]) =>
    tq(
      'floorS',
      name,
      [x0, y, z0],
      [1, 0, 0],
      [0, 0, 1],
      x1 - x0,
      z1 - z0,
      [0, 1, 0],
      x0 - ph[0],
      z0 - ph[1],
    );
  const ce = (name, x0, z0, x1, z1, y) =>
    tq('ceilS', name, [x0, y, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, [0, -1, 0], x0, z0);
  // sheet lining on an axis wall face: a..b ([x, z]) along it, n into the room, y0..y1, standing off the face by off
  const twl = (name, a, b, n, y0, y1, off = 0.012) => {
    const ax = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]),
      lo = ax ? Math.min(a[0], b[0]) : Math.min(a[1], b[1]),
      len = Math.abs(ax ? b[0] - a[0] : b[1] - a[1]);
    const o = ax ? [lo, y0, a[1] + n[1] * off] : [a[0] + n[0] * off, y0, lo];
    tq(
      'wallS',
      name,
      o,
      ax ? [1, 0, 0] : [0, 0, 1],
      [0, 1, 0],
      len,
      y1 - y0,
      [n[0], 0, n[1]],
      lo,
      y0,
    );
  };
  // contact darkening (the sheet's ramp slot, dark at the junction)
  const AU0 = slotUV(9, 0.2, 0.02),
    AU1 = slotUV(9, 0.8, 0.98),
    AOUV = [
      [AU0[0], AU0[1]],
      [AU1[0], AU0[1]],
      [AU1[0], AU1[1]],
      [AU0[0], AU1[1]],
    ];
  const ao = (p0, p1, n, y, dir, h, off = 0.012, fw = 0) => {
    if (dry) return;
    const A = [p0[0] + n[0] * off, y, p0[1] + n[1] * off],
      Bp = [p1[0] + n[0] * off, y, p1[1] + n[1] * off],
      up = (p, d) => [p[0], p[1] + d, p[2]];
    if (h > 0) qn('aoS', A, Bp, up(Bp, dir * h), up(A, dir * h), [n[0], 0, n[1]], AOUV);
    if (fw > 0) {
      const yy = y + dir * 0.004,
        out = (p) => [p[0] + n[0] * fw, yy, p[2] + n[1] * fw],
        a2 = [A[0], yy, A[2]],
        b2 = [Bp[0], yy, Bp[2]];
      qn('aoS', a2, b2, out(b2), out(a2), [0, dir, 0], AOUV);
    }
  };
  // box against an axis wall face: p0..p1 along the face, n ([x, z]) into the room, from off to off + dep, y0..y1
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
  const runs = (a, b, cs = []) => {
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1,
      lo = Math.min(a[ax], b[ax]),
      hi = Math.max(a[ax], b[ax]),
      out = [];
    let at = lo;
    for (const [c0, c1] of [...cs].sort((p, q) => p[0] - q[0])) {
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
  // dark cove base + floor / ceiling contact shadows along a wall face, cut at openings
  const skirt = (a, b, n, cs, ceil, y = 0) => {
    for (const [p0, p1] of runs(a, b, cs)) {
      onWall('dark', p0, p1, n, y, y + 0.1, 0.012);
      ao(p0, p1, n, y + 0.1, 1, 0.22, 0.014);
      ao(p0, p1, n, y, 1, 0, 0.014, 0.28);
    }
    if (ceil) ao(a, b, n, ceil, -1, 0.35, 0.012, 0.25);
  };
  // vertical prism over a convex local polygon (CCW or CW), sides with metre uvs, optional top / bottom caps
  const pprism = (k, pts, y0, y1, o = {}) => {
    if (dry) return;
    let s = 0;
    const cx = pts.reduce((t, p) => t + p[0], 0) / pts.length,
      cz = pts.reduce((t, p) => t + p[1], 0) / pts.length;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length],
        len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let nx = b[1] - a[1],
        nz = -(b[0] - a[0]);
      if (nx * ((a[0] + b[0]) / 2 - cx) + nz * ((a[1] + b[1]) / 2 - cz) < 0) {
        nx = -nx;
        nz = -nz;
      }
      if (o.sides !== false)
        qn(
          k,
          [a[0], y0, a[1]],
          [b[0], y0, b[1]],
          [b[0], y1, b[1]],
          [a[0], y1, a[1]],
          [nx, 0, nz],
          [
            [s, y0],
            [s + len, y0],
            [s + len, y1],
            [s, y1],
          ],
        );
      s += len;
      if (o.top) {
        const Bf = B(k),
          c3 = [cx, y1, cz],
          p3 = [a[0], y1, a[1]],
          q3 = [b[0], y1, b[1]];
        if (dot(crs(sub(p3, c3), sub(q3, c3)), [0, 1, 0]) >= 0) Bf.tri(c3, p3, q3, [cx, cz], a, b);
        else Bf.tri(c3, q3, p3, [cx, cz], b, a);
      }
      if (o.bot) {
        const Bf = B(k),
          c3 = [cx, y0, cz],
          p3 = [a[0], y0, a[1]],
          q3 = [b[0], y0, b[1]];
        if (dot(crs(sub(p3, c3), sub(q3, c3)), [0, -1, 0]) >= 0) Bf.tri(c3, p3, q3, [cx, cz], a, b);
        else Bf.tri(c3, q3, p3, [cx, cz], b, a);
      }
    }
  };
  const ngon = (cx, cz, r, n, rot = Math.PI / n) =>
    Array.from({ length: n }, (_, i) => [
      cx + Math.sin(rot + (i / n) * Math.PI * 2) * r,
      cz + Math.cos(rot + (i / n) * Math.PI * 2) * r,
    ]);
  const exitSign = (cx, cy, cz, n) => {
    const t = [-n[1], n[0]];
    onWall(
      'dark',
      [cx - t[0] * 0.33, cz - t[1] * 0.33],
      [cx + t[0] * 0.33, cz + t[1] * 0.33],
      n,
      cy - 0.15,
      cy + 0.15,
      0.04,
    );
    cell(
      cx + n[0] * 0.045,
      cy,
      cz + n[1] * 0.045,
      0.6,
      0.25,
      [n[0], 0, n[1]],
      LL_ATLAS.exit,
      'screenL',
    );
  };
  // 2 x 4 troffer flush with a ceiling at y (long axis along ax)
  const troffer = (x, z, y, ax = 'z') => {
    const hx = ax === 'z' ? 0.29 : 0.59,
      hz = ax === 'z' ? 0.59 : 0.29;
    bx('lightS', x - hx, y - 0.02, z - hz, x + hx, y, z + hz);
    bx('steel', x - hx - 0.02, y - 0.012, z - hz - 0.02, x + hx + 0.02, y - 0.002, z + hz + 0.02);
  };
  const downlight = (x, z, y) => {
    pprism('lightS', ngon(x, z, 0.1, 10), y - 0.012, y, { sides: false, bot: true });
    pprism('steel', ngon(x, z, 0.13, 10), y - 0.006, y - 0.002, { sides: false, bot: true });
  };
  // closed oak door (i02): leaf in an oak frame, a dark louvre low down, a narrow vision strip; its room-number sign beside it
  const closedDoor = (p, n, w = 0.92, h = 2.15, t = '') => {
    const tt = [-n[1], n[0]],
      A = (s) => [p[0] + tt[0] * s, p[1] + tt[1] * s];
    onWall('oak', A(-w / 2), A(w / 2), n, 0, h, 0.02);
    onWall('oak', A(-w / 2 - 0.07), A(-w / 2), n, 0, h + 0.07, 0.045);
    onWall('oak', A(w / 2), A(w / 2 + 0.07), n, 0, h + 0.07, 0.045);
    onWall('oak', A(-w / 2 - 0.07), A(w / 2 + 0.07), n, h, h + 0.07, 0.045);
    onWall('dark', A(-w / 2 + 0.16), A(w / 2 - 0.16), n, 0.15, 0.55, 0.026); // louvre
    for (let y = 0.2; y < 0.53; y += 0.07)
      onWall('oak', A(-w / 2 + 0.16), A(w / 2 - 0.16), n, y, y + 0.025, 0.032);
    onWall('vis', A(-w / 2 + 0.14), A(-w / 2 + 0.26), n, 1.05, 1.9, 0.024); // vision strip (hinge side)
    const hx = A(w / 2 - 0.12);
    bx(
      'steel',
      hx[0] + n[0] * 0.02 - 0.03,
      0.98,
      hx[1] + n[1] * 0.02 - 0.03,
      hx[0] + n[0] * 0.07 + 0.03,
      1.04,
      hx[1] + n[1] * 0.07 + 0.03,
    );
    if (t) {
      const sp = A(w / 2 + 0.38);
      cell(
        sp[0] + n[0] * 0.012,
        1.55,
        sp[1] + n[1] * 0.012,
        0.3,
        0.15,
        [n[0], 0, n[1]],
        LL_ATLAS.roomSign(sign(t)),
      );
    }
  };
  // a pair of closed leaves (smoke doors / double room doors) with vision panels
  const doubleDoor = (p, n, w = 1.8, h = 2.2, t = '', exit = false) => {
    const tt = [-n[1], n[0]],
      A = (s) => [p[0] + tt[0] * s, p[1] + tt[1] * s];
    onWall('oak', A(-w / 2), A(w / 2), n, 0, h, 0.02);
    onWall('dark', A(-0.008), A(0.008), n, 0, h, 0.03);
    for (const s of [-1, 1]) {
      onWall('vis', A(s * 0.2), A(s * 0.62), n, 1.0, 1.9, 0.026);
      onWall('steel', A(s * 0.1), A(s * 0.75), n, 0.96, 1.02, 0.07);
    }
    onWall('oak', A(-w / 2 - 0.07), A(-w / 2), n, 0, h + 0.07, 0.045);
    onWall('oak', A(w / 2), A(w / 2 + 0.07), n, 0, h + 0.07, 0.045);
    onWall('oak', A(-w / 2 - 0.07), A(w / 2 + 0.07), n, h, h + 0.07, 0.045);
    if (t) {
      const sp = A(w / 2 + 0.4);
      cell(
        sp[0] + n[0] * 0.012,
        1.55,
        sp[1] + n[1] * 0.012,
        0.3,
        0.15,
        [n[0], 0, n[1]],
        LL_ATLAS.roomSign(sign(t)),
      );
    }
    if (exit) exitSign(p[0], h + 0.32, p[1], n);
  };
  // oak-framed cork board with flyers on an axis wall face, centred at c along it
  let fi = 0;
  const cork = (face, c, w, n) => {
    const P = (s) => (n[0] === 0 ? [c + s, face] : [face, c + s]);
    onWall('oak', P(-w / 2 - 0.04), P(w / 2 + 0.04), n, 0.96, 2.04, 0.025);
    const a = P(-w / 2),
      b = P(w / 2);
    twl('cork', a, b, n, 1.0, 2.0, 0.03);
    const cnt = Math.max(2, Math.floor(w / 0.36));
    for (let i = 0; i < cnt; i++) {
      const s = -w / 2 + (w * (i + 0.5)) / cnt,
        y = 1.5 + (((i * 37 + fi * 11) % 5) - 2) * 0.06,
        q = P(s);
      cell(
        q[0] + n[0] * 0.033,
        y,
        q[1] + n[1] * 0.033,
        0.27,
        0.4,
        [n[0], 0, n[1]],
        LL_ATLAS.flyer(fi++ % 8),
      );
    }
  };
  const SURF = 'concrete';
  // straight wall a -> b (centre line, local [x, z]); thick 0.3 unless set
  const W = (a, b, o = {}) =>
    K.wallWithOpenings(a, b, {
      thick: 0.3,
      surface: SURF,
      mat: 'wall',
      revealMat: o.mat ?? 'wall',
      frameMat: 'steel',
      ...o,
    });
  // wall along x (constant z) whose face toward side s (+1 = +z) is at z, from x0 to x1; openings in x (absolute)
  const WX = (z, s, x0, x1, y1, o = {}) =>
    W([x0, z - s * 0.15], [x1, z - s * 0.15], {
      y1,
      ...o,
      doors: (o.doors || []).map((d) => ({ ...d, u0: d.u0 - x0, u1: d.u1 - x0 })),
      windows: (o.windows || []).map((d) => ({ ...d, u0: d.u0 - x0, u1: d.u1 - x0 })),
    });
  const WZ = (x, s, z0, z1, y1, o = {}) =>
    W([x - s * 0.15, z0], [x - s * 0.15, z1], {
      y1,
      ...o,
      doors: (o.doors || []).map((d) => ({ ...d, u0: d.u0 - z0, u1: d.u1 - z0 })),
      windows: (o.windows || []).map((d) => ({ ...d, u0: d.u0 - z0, u1: d.u1 - z0 })),
    });
  const navPush = (ax, az, bx2, bz, w) => {
    if (!dry) return;
    const a = K.toW(ax, az),
      b = K.toW(bx2, bz);
    K.navOpen.push([a[0], a[1], b[0], b[1], w]);
  };

  // =============================== shell: walls ===============================
  const SCREEN = (z0, z1, n = 5) =>
    Array.from({ length: n }, (_, i) => ({
      u0: z0 + ((z1 - z0) * i) / n,
      u1: z0 + ((z1 - z0) * (i + 1)) / n,
      y0: 0,
      y1: 2.55,
      glass: 'glass',
    }));
  // vestibule: outer wall behind the limestone bays (centre bay open to the transom, side bays glazed), side walls
  WX(0.3, 1, -VX - 0.3, VX + 0.3, VC, {
    revealMat: 'dark',
    doors: [{ u0: -BW, u1: BW, y1: OTOP }],
    windows: BAYS.filter((c) => c !== 0).map((c) => ({
      u0: c - BW,
      u1: c + BW,
      y0: 0,
      y1: OTOP,
      glass: 'day',
    })),
  });
  col(-BW, 0, BW, 0.3, DTOP, OTOP, { surface: 'glass', noNav: true }); // the transom
  WZ(-VX, 1, 0, SF - 0.3, VC);
  WZ(VX, -1, 0, SF - 0.3, VC);
  // the storefront line's solid walls out to the lobby's side walls (lobby face at z SF)
  WX(SF, 1, LX0 - 0.3, -VX, LC);
  WX(SF, 1, VX, LX1 + 0.3, LC);
  yield;
  // lobby west wall: the glass screen to stair hall 1S06, the door to the west corridor
  WZ(LX0, 1, SF - 0.3, LZ1 + 0.3, LC, {
    windows: SCREEN(3.2, 9.1),
    doors: [{ u0: WD0, u1: WD1, y1: 2.4 }],
  });
  // lobby east wall: the glass screen to stair hall 1S01; open beyond z EZ0 to the east passage and corridor
  WZ(LX1, -1, SF - 0.3, EZ0, LC, { windows: SCREEN(3.2, 9.1) });
  // south: the walnut mural wall and its returns, the short wall west of the stub
  W([-8.0, LZ1], [7.8, LZ1], { y1: LCI, mat: 'walnut', revealMat: 'walnut' });
  WZ(-8.0, -1, LZ1 - 0.15, 15.6, LCI);
  WX(15.3, -1, SX1 - 0.3, -8.0, LCI);
  WZ(7.8, 1, LZ1 - 0.15, 15.8, LCI);
  WX(15.5, -1, 7.8, KX0, LCI);
  WX(LZ1, -1, LX0 - 0.3, SX0, LCI);
  // south-west stub (to the rooms off the south wing)
  WZ(SX0, 1, LZ1, SZ1 + 0.3, CC);
  WZ(SX1, -1, 15.3, SZ1 + 0.3, CC);
  WX(SZ1, -1, SX0 - 0.3, SX1 + 0.3, CC);
  yield;
  // west corridor (the 1418 recess off its north side), its end wall
  WX(WZ0, 1, WX0 - 0.3, LX0 - 0.3, CC, { doors: [{ u0: -39.5, u1: -38.3, y1: 2.6 }] });
  WX(WZ1, -1, WX0 - 0.3, LX0 - 0.3, CC);
  WZ(WX0, 1, WZ0, WZ1, CC);
  WX(8.45, 1, -39.8, -38.0, 2.6);
  WZ(-39.5, 1, 8.45, WZ0 - 0.3, 2.6);
  WZ(-38.3, -1, 8.45, WZ0 - 0.3, 2.6);
  yield;
  // east passage (to the east block), the east corridor, the passage to 1105
  WX(EZ0, 1, LX1, EX1 + 0.3, CC);
  WX(EZ1, -1, KX1, EX1 + 0.3, CC);
  WZ(EX1, -1, EZ0, EZ1, CC);
  WZ(KX0, 1, 15.5, KZ1 + 0.3, CC);
  WZ(KX1, -1, EZ1, KZ1 + 0.3, CC, { doors: [{ u0: PZ0, u1: PZ1, y1: 2.6 }] });
  WX(KZ1, -1, KX0, KX1, CC);
  WX(PZ0, 1, KX1, HX0 - 0.3, CC);
  WX(PZ1, -1, KX1, HX0 - 0.3, CC);
  yield;
  // LILY 1105: the entry pair at stage level on the west wall
  WZ(HX0, 1, HZ0 - 0.3, HZ1 + 0.3, HC, { doors: [{ u0: 35.75, u1: 37.35, y1: 2.3 }] });
  WZ(HX1, -1, HZ0, HZ1, HC);
  WX(HZ0, 1, HX0 - 0.3, HX1 + 0.3, HC);
  WX(HZ1, -1, HX0 - 0.3, HX1 + 0.3, HC);
  // bulkheads: lobby ceiling down to the corridors'
  bx('wall', SX0, CC, 15.2, SX1, LCI, 15.4);
  bx('wall', KX0, CC, 15.4, LX1, LCI, 15.6);
  bx('wall', LX1 - 0.1, CC, EZ0, LX1 + 0.1, LCI, 15.6);
  yield;

  // =============================== shell: floors, ceilings ===============================
  {
    const PH = [-11.5, 5.4],
      R0x = -11.5,
      R1x = 10.6,
      R0z = 5.4,
      R1z = 11.7,
      RW = 1.22; // the checker band (outer edge) and the grid phase
    fl('terr', -VX, 0.3, VX, SF);
    fl('tileF', LX0, SF, LX1, R0z, 0, PH);
    fl('tileF', LX0, R1z, LX1, LZ1, 0, PH);
    fl('tileF', LX0, R0z, R0x, R1z, 0, PH);
    fl('tileF', R1x, R0z, LX1, R1z, 0, PH);
    fl('tileF', R0x + RW, R0z + RW, R1x - RW, R1z - RW, 0, PH);
    fl('chk', R0x, R0z, R1x, R0z + RW, 0, PH);
    fl('chk', R0x, R1z - RW, R1x, R1z, 0, PH);
    fl('chk', R0x, R0z + RW, R0x + RW, R1z - RW, 0, PH);
    fl('chk', R1x - RW, R0z + RW, R1x, R1z - RW, 0, PH);
    fl('tileF', SX1, LZ1, -8.0, 15.3, 0, PH);
    fl('tileF', 7.8, LZ1, LX1, 15.5, 0, PH);
    fl('vct', WX0, WZ0, LX0, WZ1);
    fl('vct', -39.5, 8.45, -38.3, WZ0);
    fl('vct', LX0 - 0.3, WD0, LX0, WD1);
    fl('vct', SX0, LZ1, SX1, SZ1);
    fl('vct', LX1, EZ0, EX1, EZ1);
    fl('vct', LX1, EZ1, KX1, 15.5);
    fl('vct', KX0, 15.5, KX1, KZ1);
    fl('vct', KX1, PZ0, HX0, PZ1);
    fl('vct', HX0 - 0.3, 35.75, HX0, 37.35);
    fl('vct', HX0, 34.6, HX1, HZ1); // the stage (tier 0 covers it under the front arc)
    bx('steel', -BW, 0, 0, BW, 0.006, 0.3);
    bx('dark', -1.6, 0, 0.45, 1.6, 0.012, 2.55); // threshold, mat
    yield;
    // ceilings: plaster in the vestibule and lobby (the high cove band at the storefront), lay-in in the corridors, 1105 dark
    ce('plaster', -VX, 0.3, VX, SF, VC);
    ce('plaster', LX0, SF, LX1, CZ, LC);
    ce('plaster', LX0, CZ, LX1, 15.3, LCI);
    ce('plaster', 7.8, 15.3, LX1, 15.5, LCI);
    if (!dry) qn('wall', [LX0, LCI, CZ], [LX1, LCI, CZ], [LX1, LC, CZ], [LX0, LC, CZ], [0, 0, -1]); // the step to the inner ceiling
    bx('day', LX0, LC - 0.012, SF + 0.05, LX1, LC - 0.004, SF + 0.85); // the cove glow along the storefront (ow-lobby-2)
    bx('day', LX0, LCI - 0.012, CZ + 0.02, LX1, LCI - 0.004, CZ + 0.3);
    ce('layIn', WX0, WZ0, LX0, WZ1, CC);
    ce('layIn', -39.5, 8.45, -38.3, WZ0, 2.6);
    ce('layIn', SX0, 15.3, SX1, SZ1, CC);
    ce('layIn', LX1, EZ0, EX1, EZ1, CC);
    ce('layIn', LX1, EZ1, KX1, 15.5, CC);
    ce('layIn', KX0, 15.5, KX1, KZ1, CC);
    ce('layIn', KX1, PZ0, HX0, PZ1, CC);
    ce('acD', HX0, HZ0, HX1, HZ1, HC);
  }
  yield;

  // =============================== vestibule, storefront ===============================
  {
    // the outer centre doors' transom pane and bar; the leaves stand open into the vestibule
    pan('day', 0, (DTOP + OTOP) / 2, 0.15, 2 * BW, OTOP - DTOP, [0, 0, 1]);
    bx('dark', -BW, DTOP - 0.04, 0.08, BW, DTOP + 0.04, 0.3);
    const leaf = (x0, x1, z0, z1, y1, k = 'dark') => {
      // an open glazed leaf, thin in x, from z0 to z1
      bx(k, x0, 0.01, z0, x1, y1, z0 + 0.06);
      bx(k, x0, 0.01, z1 - 0.06, x1, y1, z1);
      bx(k, x0, 0.01, z0 + 0.06, x1, 0.22, z1 - 0.06);
      bx(k, x0, y1 - 0.1, z0 + 0.06, x1, y1, z1 - 0.06);
      bx('glass', x0 + 0.015, 0.22, z0 + 0.06, x1 - 0.015, y1 - 0.1, z1 - 0.06); // clear, as the storefront
      col(x0 - 0.02, z0, x1 + 0.02, z1, 0, y1, { surface: 'metal', noNav: true });
    };
    for (const s of [-1, 1])
      leaf(
        Math.min(s * (BW - 0.05), s * BW),
        Math.max(s * (BW - 0.05), s * BW),
        0.3,
        0.3 + BW,
        DTOP - 0.02,
      );
    yield;
    closedDoor([-VX, 1.55], [1, 0], 0.92, 2.15, '1405');
    closedDoor([VX, 1.55], [-1, 0], 0.92, 2.15, '1404');
    skirt(
      [-VX, 0.3],
      [VX, 0.3],
      [0, 1],
      BAYS.filter((c) => c !== 0)
        .map((c) => [c - BW, c + BW])
        .concat([[-BW, BW]]),
      VC,
    );
    skirt([-VX, 0.3], [-VX, SF - 0.3], [1, 0], [[1.05, 2.05]], VC);
    skirt([VX, 0.3], [VX, SF - 0.3], [-1, 0], [[1.05, 2.05]], VC);
    for (const x of [-6.06, -2.02, 2.02, 6.06]) downlight(x, 1.55, VC);
    yield;
    // the aluminium storefront at z SF: five door pairs on the bays (the centre pair open), fixed glass between, a transom
    const z0 = SF - 0.06,
      z1 = SF + 0.06,
      TT = 2.3,
      CXS = [-5.4, 5.4],
      CR = 0.45;
    const fixed = [];
    let at = -VX;
    for (const c of BAYS) {
      fixed.push([at, c - SDW]);
      at = c + SDW;
    }
    fixed.push([at, VX]);
    const panes = [];
    for (const [a, b] of fixed) {
      // minus the two columns that stand in the line
      let segs = [[a, b]];
      for (const cx of CXS)
        segs = segs.flatMap(([p, q]) =>
          cx + CR <= p || cx - CR >= q
            ? [[p, q]]
            : [
                [p, cx - CR],
                [cx + CR, q],
              ].filter(([u, v]) => v - u > 0.05),
        );
      panes.push(...segs);
    }
    const mull = (x, y0 = 0, y1 = VC) =>
      bx('steel', x - 0.03, y0, z0 - 0.02, x + 0.03, y1, z1 + 0.02);
    yield;
    for (const [a, b] of panes) {
      pan('glass', (a + b) / 2, VC / 2, SF, b - a, VC, [0, 0, 1]);
      mull(a);
      mull(b);
      if (b - a > 1.5) mull((a + b) / 2);
      col(a, z0, b, z1, 0, VC, { surface: 'glass' });
    }
    for (const c of BAYS) {
      const a = c - SDW,
        b = c + SDW;
      pan('glass', c, (TT + VC) / 2, SF, b - a, VC - TT, [0, 0, 1]);
      mull(a);
      mull(b);
      if (c === 0) {
        // open: the leaves swung into the lobby at the jambs
        col(a, z0, b, z1, TT, VC, { surface: 'glass', noNav: true });
        leaf(a, a + 0.05, SF + 0.06, SF + 0.06 + SDW, TT - 0.02, 'steel');
        leaf(b - 0.05, b, SF + 0.06, SF + 0.06 + SDW, TT - 0.02, 'steel');
        continue;
      }
      pan('glass', c, TT / 2, SF, b - a, TT, [0, 0, 1]);
      mull(c);
      bx('steel', a, 0, z0 - 0.01, b, 0.2, z1 + 0.01);
      for (const s of [-1, 1]) bx('steel', c + s * 0.12, 1.0, z1, c + s * 0.6, 1.04, z1 + 0.07);
      col(a, z0, b, z1, 0, VC, { surface: 'glass' });
    }
    bx('steel', -VX, TT - 0.03, z0 - 0.02, VX, TT + 0.03, z1 + 0.02);
    bx('steel', -VX, 0, z0 - 0.02, VX, 0.05, z1 + 0.02);
    bx('steel', -VX, VC - 0.05, z0 - 0.02, VX, VC, z1 + 0.02);
    bx('wall', -VX, VC, SF - 0.15, VX, LC, SF); // the bulkhead over the storefront (lobby side)
    navPush(0, 0.3, 0, 5.0, 1.8);
    // verde marble pilasters at the storefront's ends
    for (const s of [-1, 1]) {
      bx('marble', s * VX - 0.35, 0, SF - 0.3, s * VX + 0.35, LC, SF + 0.3);
      col(s * VX - 0.35, SF - 0.3, s * VX + 0.35, SF + 0.3, 0, LC);
    }
  }
  yield;

  // =============================== lobby 1D01 ===============================
  {
    // chamfered verde-marble columns: two in the storefront line under the cove, two inside (ow-lobby-2), a groove band near the top
    const chamf = (cx, cz, h = 0.45, c = 0.12) => [
      [cx - h + c, cz - h],
      [cx + h - c, cz - h],
      [cx + h, cz - h + c],
      [cx + h, cz + h - c],
      [cx + h - c, cz + h],
      [cx - h + c, cz + h],
      [cx - h, cz + h - c],
      [cx - h, cz - h + c],
    ];
    for (const [x, z, top] of [
      [-5.4, SF, LC],
      [5.4, SF, LC],
      [-5.4, 9.6, LCI],
      [5.4, 9.6, LCI],
    ]) {
      pprism('marble', chamf(x, z), 0, top);
      pprism('dark', chamf(x, z, 0.457), top - 0.42, top - 0.39);
      pprism('dark', chamf(x, z, 0.457), top - 0.34, top - 0.31);
      col(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0, top);
    }
    yield;
    // the south wall: marble dado with a ledge, the walnut above it, the Wolter mural (decal traced from ow-lobby-0), plants
    const zf = LZ1 - 0.15; // the walnut face
    bx('marble', -8.0, 0, zf - 0.32, 7.8, 0.98, zf);
    bx('marble', -8.0, 0.98, zf - 0.36, 7.8, 1.02, zf);
    col(-8.0, zf - 0.36, 7.8, zf, 0, 1.02);
    if (!dry)
      qn(
        'mural',
        [-5.33, 1.2, zf - 0.006],
        [5.33, 1.2, zf - 0.006],
        [5.33, 3.2, zf - 0.006],
        [-5.33, 3.2, zf - 0.006],
        [0, 0, -1],
        [
          [1, 0],
          [0, 0],
          [0, 1],
          [1, 1],
        ],
      );
    yield;
    // planters on the ledge: a tapered round pot with a rolled rim, soil, and arching strap leaves (both faces)
    const ring = (cx, cz, r, n = 10) =>
      Array.from({ length: n }, (_, i) => [
        cx + r * Math.cos((i / n) * Math.PI * 2),
        cz + r * Math.sin((i / n) * Math.PI * 2),
      ]);
    const two = (k, a, b, c, d, n) => {
      qn(k, a, b, c, d, n);
      qn(k, a, b, c, d, [-n[0], -n[1], -n[2]]);
    };
    for (const x of [-7.6, -4.9, 4.4, 7.1]) {
      const cz = zf - 0.17,
        lo = ring(x, cz, 0.12),
        hi = ring(x, cz, 0.165);
      for (let i = 0; i < 10; i++) {
        const j = (i + 1) % 10,
          am = ((i + 0.5) / 10) * Math.PI * 2;
        qn(
          'dark',
          [lo[i][0], 1.02, lo[i][1]],
          [lo[j][0], 1.02, lo[j][1]],
          [hi[j][0], 1.27, hi[j][1]],
          [hi[i][0], 1.27, hi[i][1]],
          [Math.cos(am), 0.18, Math.sin(am)],
        );
      }
      pprism('dark', ring(x, cz, 0.18), 1.26, 1.3, { top: false });
      pprism('dark', ring(x, cz, 0.16), 1.26, 1.275, { top: true, sides: false });
      const n = 13;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + x * 1.7,
          ca = Math.cos(a),
          sa = Math.sin(a),
          L = 0.36 + ((i * 7) % 5) * 0.05,
          up = 0.32 + ((i * 3) % 4) * 0.07,
          w = 0.035,
          tx = -sa * w,
          tz = ca * w;
        // base, knee (high, part-way out), tip (out and drooping): two bent quads, a pointed tip
        const P = (r, y) => [x + ca * r, 1.28 + y, cz + sa * r * 0.75],
          b0 = P(0.02, 0),
          k1 = P(L * 0.45, up),
          t2 = P(L, up * 0.55);
        two(
          'leaf',
          [b0[0] - tx * 0.5, b0[1], b0[2] - tz * 0.5],
          [b0[0] + tx * 0.5, b0[1], b0[2] + tz * 0.5],
          [k1[0] + tx, k1[1], k1[2] + tz],
          [k1[0] - tx, k1[1], k1[2] - tz],
          [-ca * 0.6, 0.8, -sa * 0.6],
        );
        two(
          'leaf',
          [k1[0] - tx, k1[1], k1[2] - tz],
          [k1[0] + tx, k1[1], k1[2] + tz],
          [t2[0] + tx * 0.1, t2[1], t2[2] + tz * 0.1],
          [t2[0] - tx * 0.1, t2[1], t2[2] - tz * 0.1],
          [ca * 0.4, 0.9, sa * 0.4],
        );
      }
    }
    skirt([LX0, SF], [-VX - 0.35, SF], [0, 1], [], LC);
    skirt([VX + 0.35, SF], [LX1, SF], [0, 1], [], LC);
    skirt(
      [LX0, SF],
      [LX0, LZ1],
      [1, 0],
      [
        [3.2, 9.1],
        [WD0, WD1],
      ],
      0,
    );
    skirt([LX1, SF], [LX1, EZ0], [-1, 0], [[3.2, 9.1]], 0);
    ao([-8.0, zf - 0.36], [7.8, zf - 0.36], [0, -1], 0, 1, 0, 0.012, 0.3);
    yield;
    // frieze over both stair screens, the ELEVATOR sign over the west corridor door, the directory, the TV
    cell(LX0 + 0.012, 2.9, 6.15, 5.9, 0.62, [1, 0, 0], LL_ATLAS.frieze);
    cell(LX1 - 0.012, 2.9, 6.15, 5.9, 0.62, [-1, 0, 0], LL_ATLAS.frieze);
    cell(LX0 + 0.012, 2.68, (WD0 + WD1) / 2, 1.36, 0.34, [1, 0, 0], LL_ATLAS.elev);
    onWall('dark', [LX0, 12.85], [LX0, 14.05], [1, 0], 1.05, 2.05, 0.03);
    cell(LX0 + 0.032, 1.55, 13.45, 1.14, 0.94, [1, 0, 0], LL_ATLAS.directory);
    onWall('dark', [10.4, SF], [12.6, SF], [0, 1], 1.5, 2.76, 0.06);
    cell(11.5, 2.13, SF + 0.062, 2.12, 1.18, [0, 0, 1], LL_ATLAS.tv, 'screenL');
    yield;
    // study benches (MillerKnoll-style units: white table, dark bench, grey upholstered back in a white frame)
    const bench = (x, z, s) => {
      // a bench of 1.6 m on the side s (+1 = +z) of a table at z
      const zs0 = z + s * 0.4,
        zs1 = z + s * 0.9,
        zb = z + s * 0.95;
      bx('dark', x - 0.8, 0.38, Math.min(zs0, zs1), x + 0.8, 0.46, Math.max(zs0, zs1));
      bx('uph', x - 0.78, 0.46, Math.min(zs1, zb), x + 0.78, 0.95, Math.max(zs1, zb));
      bx(
        'white',
        x - 0.82,
        0.95,
        Math.min(zs1, zb) - 0.01,
        x + 0.82,
        0.99,
        Math.max(zs1, zb) + 0.01,
      );
      for (const e of [-1, 1]) {
        bx(
          'white',
          x + e * 0.8 - 0.02,
          0.38,
          Math.min(zs1, zb) - 0.01,
          x + e * 0.8 + 0.02,
          0.99,
          Math.max(zs1, zb) + 0.01,
        );
        bx(
          'steel',
          x + e * 0.7 - 0.02,
          0,
          (zs0 + zs1) / 2 - 0.02,
          x + e * 0.7 + 0.02,
          0.38,
          (zs0 + zs1) / 2 + 0.02,
        );
      }
    };
    const unit = (x, z, sides) => {
      bx('white', x - 0.8, 0.72, z - 0.35, x + 0.8, 0.75, z + 0.35);
      for (const e of [-1, 1])
        bx('steel', x + e * 0.72 - 0.025, 0, z - 0.3, x + e * 0.72 + 0.025, 0.72, z + 0.3);
      for (const s of sides) bench(x, z, s);
      const za = Math.min(z - 0.35, ...sides.map((s) => z + s * 0.96)),
        zb = Math.max(z + 0.35, ...sides.map((s) => z + s * 0.96));
      col(x - 0.82, za, x + 0.82, zb, 0, 0.99, { surface: 'wood' });
    };
    for (const x of [-8.6, -2.8, 2.8, 8.0]) unit(x, 7.9, [-1, 1]);
    for (const x of [-8.6, 0, 8.0]) unit(x, 10.85, [-1, 1]);
    for (const x of [-6.2, -2.4, 2.4, 6.2]) unit(x, 13.4, [-1]);
    yield;
    // recessed downlights (photos: a regular grid in the plaster), a pool on the tile
    for (let x = -12; x <= 12.01; x += 2.4) {
      downlight(x, 4.2, LC);
      for (let z = 6.6; z <= 14.01; z += 2.0) downlight(x, z, LCI);
    }
    K.lightPool(0, 9.0, 5.0, { intensity: 0.1, sx: 2.2, sz: 0.9 });
  }
  yield;

  // =============================== stair halls 1S06 / 1S01 (seen through the screens) ===============================
  {
    const vq = (k, x0, z0, x1, z1, y0, y1, n) =>
      qn(
        k,
        [x0, y0, z0],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z0],
        [n[0], 0, n[1]],
        [
          [0, y0],
          [Math.hypot(x1 - x0, z1 - z0), y0],
          [Math.hypot(x1 - x0, z1 - z0), y1],
          [0, y1],
        ],
      );
    for (const [s, xs, xa, xb, zS] of [
      [-1, -15.0, -20.0, LX0 - 0.3, WZ0 - 0.3],
      [1, 14.1, LX1 + 0.3, EX1, EZ0 - 0.3],
    ]) {
      fl('terr', xa, 3.1, xb, zS);
      ce('plaster', xa, 3.1, xb, zS, LC);
      vq('wall', xa, 3.1, xb, 3.1, 0, LC, [0, 1]);
      vq('wall', s < 0 ? xa : xb, 3.1, s < 0 ? xa : xb, zS, 0, LC, [-s, 0]);
      const wx = s < 0 ? -16.7 : 16.4;
      pan('day', wx, 2.2, 3.12, 1.8, 3.0, [0, 0, 1]);
      onWall('steel', [wx - 0.9, 3.1], [wx + 0.9, 3.1], [0, 1], 2.15, 2.21, 0.04);
      // two flights up in the middle (12 x 0.175 to a landing at 2.1), wells down on either side with rails
      for (const [z0, z1] of [
        [4.9, 6.3],
        [6.5, 7.9],
      ]) {
        for (let i = 0; i < 12; i++) {
          const xa2 = xs + s * 0.28 * i,
            xb2 = xs + s * 0.28 * (i + 1);
          bx('laminate', Math.min(xa2, xb2), 0, z0, Math.max(xa2, xb2), 0.175 * (i + 1), z1);
          bx(
            'dark',
            Math.min(xa2, xb2) - 0.01,
            0.175 * (i + 1) - 0.01,
            z0,
            Math.min(xa2, xb2) + 0.03,
            0.175 * (i + 1) + 0.004,
            z1,
          );
        }
        const xl = xs + s * 3.36;
        bx(
          'laminate',
          Math.min(xl, s < 0 ? xa : xb),
          0,
          z0,
          Math.max(xl, s < 0 ? xa : xb),
          2.1,
          z1,
        );
        bx('steel', Math.min(xs, xl), 0.9 + 1.05, z0 - 0.03, Math.max(xs, xl), 0.95 + 1.05, z0);
      }
      for (const [z0, z1] of [
        [3.3, 4.6],
        [8.5, Math.min(9.4, zS - 0.1)],
      ]) {
        bx('dark', Math.min(xs, xs + s * 4.4), 0, z0, Math.max(xs, xs + s * 4.4), 0.006, z1);
        const zr = z0 < 5 ? z1 : z0;
        bx(
          'steel',
          Math.min(xs, xs + s * 4.4),
          0.9,
          zr - 0.025,
          Math.max(xs, xs + s * 4.4),
          0.95,
          zr + 0.025,
        );
        for (let i = 0; i <= 4; i++) {
          const x = xs + s * 1.1 * i;
          bx('steel', x - 0.02, 0, zr - 0.02, x + 0.02, 0.9, zr + 0.02);
        }
      }
      K.lightPool((xa + xb) / 2, 6.5, 2.4, { intensity: 0.06 });
    }
  }
  yield;

  // =============================== west corridor (rooms 1407-1436), the south-west stub ===============================
  {
    const N = [0, 1],
      S = [0, -1],
      span = (x, w) => [x - w / 2 - 0.08, x + w / 2 + 0.08];
    const north = [
      ['1410', -24.35],
      ['1412', -28.0],
      ['1426', -47.7],
      ['1428', -50.8],
      ['1430', -53.2],
      ['1432', -55.1],
      ['1436', -58.6],
    ];
    const south = [
      ['1407', -21.6, 0.92],
      ['1409', -24.6, 1.8],
      ['1411', -29.4, 0.92],
      ['1413', -36.6, 0.92],
      ['1421', -41.1, 1.8],
      ['1423', -44.5, 0.92],
      ['1425', -51.8, 0.92],
    ];
    for (const [t, x] of north) closedDoor([x, WZ0], N, 0.92, 2.15, t);
    for (const [t, x, w] of south)
      w > 1 ? doubleDoor([x, WZ1], S, w, 2.2, t) : closedDoor([x, WZ1], S, w, 2.15, t);
    closedDoor([-38.9, 8.45], N, 0.92, 2.15);
    cell(-40.0, 1.55, WZ0 + 0.012, 0.3, 0.15, [0, 0, 1], LL_ATLAS.roomSign(sign('1418')));
    yield;
    // the elevator (west hall core): brushed steel doors in a steel frame, call buttons
    onWall('steel', [-16.85, WZ0], [-15.55, WZ0], N, 0, 2.25, 0.03);
    onWall('steel', [-16.75, WZ0], [-15.65, WZ0], N, 0, 2.15, 0.045);
    onWall('dark', [-16.205, WZ0], [-16.195, WZ0], N, 0, 2.15, 0.05);
    onWall('steel', [-15.3, WZ0], [-15.18, WZ0], N, 1.0, 1.24, 0.03);
    cell(-16.2, 2.45, WZ0 + 0.012, 0.3, 0.15, [0, 0, 1], LL_ATLAS.roomSign(sign('ELEV')));
    yield;
    doubleDoor([WX0, 11.4], [1, 0], 1.8, 2.2, '', true); // the smoke doors at the west end
    cork(WZ0, -33.0, 1.8, N);
    cork(WZ0, -43.0, 1.2, N);
    cork(WZ1, -32.8, 1.8, S);
    cork(WZ1, -47.8, 1.5, S);
    // a drinking fountain and bins by the lobby
    onWall('steel', [-17.2, WZ1], [-16.6, WZ1], S, 0.78, 0.98, 0.42);
    onWall('steel', [-17.1, WZ1], [-16.7, WZ1], S, 0.2, 0.78, 0.2);
    onWall('dark', [-18.2, WZ1], [-17.7, WZ1], S, 0, 0.82, 0.42);
    onWall('dark', [-18.8, WZ1], [-18.3, WZ1], S, 0, 0.82, 0.42);
    col(-18.8, WZ1 - 0.42, -16.6, WZ1, 0, 0.98, { surface: 'metal' });
    yield;
    skirt(
      [WX0, WZ0],
      [LX0, WZ0],
      N,
      north
        .map(([, x]) => span(x, 0.92))
        .concat([
          [-39.5, -38.3],
          [-16.85, -15.55],
        ]),
      CC,
    );
    skirt(
      [WX0, WZ1],
      [LX0, WZ1],
      S,
      south.map(([, x, w]) => span(x, w)),
      CC,
    );
    skirt([WX0, WZ0], [WX0, WZ1], [1, 0], [[10.4, 12.4]], CC);
    for (let x = -58.2; x <= -15.0; x += 2.4) troffer(x, 11.4, CC, 'x');
    for (let x = -57; x <= -16; x += 4.8) K.lightPool(x, 11.4, 1.5, { intensity: 0.07 });
    exitSign(LX0 - 0.3, 2.68, 11.25, [-1, 0]);
    yield;
    // south-west stub: closed pair to the south wing at its end
    doubleDoor([(SX0 + SX1) / 2, SZ1], S, 1.8, 2.2, '', true);
    skirt([SX0, LZ1], [SX0, SZ1], [1, 0], [], CC);
    skirt([SX1, 15.3], [SX1, SZ1], [-1, 0], [], CC);
    for (const z of [16.6, 19.0, 21.2]) troffer((SX0 + SX1) / 2, z, CC);
    K.lightPool((SX0 + SX1) / 2, 18.5, 1.6, { intensity: 0.06 });
  }
  yield;

  // =============================== east passage, east corridor (rooms 1101-1136, 1403), the passage to 1105 ===============================
  {
    const E = [-1, 0],
      Wn = [1, 0],
      span = (z, w) => [z - w / 2 - 0.08, z + w / 2 + 0.08];
    for (const z of [15.7, 21.7, 27.7, 33.7]) {
      bx('wall', 12.3, 0, z - 0.25, 12.8, CC, z + 0.25);
      bx('dark', 12.29, 0, z - 0.26, 12.81, 0.1, z + 0.26);
      col(12.3, z - 0.25, 12.8, z + 0.25, 0, CC, { surface: 'concrete' });
    }
    const east = [
        ['1403', 13.9],
        ['1101', 23.1],
        ['1102', 25.8],
        ['1103', 30.3],
      ],
      west = [
        ['1136', 18.0],
        ['1135', 26.0],
        ['1132', 36.0],
      ];
    for (const [t, z] of east) closedDoor([KX1, z], E, 0.92, 2.15, t);
    for (const [t, z] of west) closedDoor([KX0, z], Wn, 0.92, 2.15, t);
    yield;
    doubleDoor([12.0, KZ1], [0, -1], 1.8, 2.2, '', true);
    doubleDoor([EX1, 11.25], E, 1.8, 2.2, '', true);
    closedDoor([17.8, PZ0], [0, 1], 0.92, 2.15, '1104');
    cell(HX0 - 0.312, 1.55, 35.35, 0.3, 0.15, [-1, 0, 0], LL_ATLAS.roomSign(sign('1105')));
    cork(KX0, 31.0, 1.8, Wn);
    cork(KX1, 19.0, 1.5, E);
    yield;
    skirt(
      [KX0, 15.5],
      [KX0, KZ1],
      Wn,
      west.map(([, z]) => span(z, 0.92)),
      CC,
    );
    skirt([KX1, EZ1], [KX1, KZ1], E, east.map(([, z]) => span(z, 0.92)).concat([[PZ0, PZ1]]), CC);
    skirt([LX1, EZ0], [EX1, EZ0], [0, 1], [], CC);
    skirt([KX1, EZ1], [EX1, EZ1], [0, -1], [], CC);
    skirt([KX1, PZ0], [HX0 - 0.3, PZ0], [0, 1], [span(17.8, 0.92)], CC);
    skirt([KX1, PZ1], [HX0 - 0.3, PZ1], [0, -1], [], CC);
    for (let x = 14.4; x <= 18.0; x += 2.4) troffer(x, 11.25, CC, 'x');
    for (let z = 14.4; z <= 39.0; z += 2.4) troffer(11.0, z, CC);
    troffer(17.3, 36.2, CC, 'x');
    for (let z = 15; z <= 38; z += 4.8) K.lightPool(11.4, z, 1.6, { intensity: 0.07 });
    K.lightPool(16.5, 11.25, 1.5, { intensity: 0.06 });
    exitSign(LX1 + 0.1, 3.06, 11.25, [1, 0]); // on the bulkhead face over the lobby opening
  }
  yield;

  // =============================== LILY 1105: lining, the front (stage, boards, screen) ===============================
  const [TCX, TCZ] = L.TC,
    NT = L.NT,
    DZ0 = 35.75,
    DZ1 = 37.35;
  const arc = (r, t) => [TCX + r * Math.sin(t), TCZ - r * Math.cos(t)];
  const tAt = (x, r) => Math.asin((x - TCX) / r);
  const clampX = (x) => Math.min(HX1, Math.max(HX0, x));
  {
    const sfb = (a, b, n, y0 = 0) => twl('sfb', a, b, n, y0, HC);
    sfb([HX0, HZ0], [HX1, HZ0], [0, 1]);
    sfb([HX0, HZ1], [HX1, HZ1], [0, -1]);
    sfb([HX1, HZ0], [HX1, HZ1], [-1, 0]);
    yield;
    sfb([HX0, HZ0], [HX0, DZ0], [1, 0]);
    sfb([HX0, DZ1], [HX0, HZ1], [1, 0]);
    sfb([HX0, DZ0], [HX0, DZ1], [1, 0], 2.3);
    // the entry pair, swung in against the wall returns, in an oak frame
    for (const z of [DZ0, DZ1]) {
      const zz = z === DZ0 ? DZ0 + 0.02 : DZ1 - 0.065;
      bx('oak', HX0 + 0.03, 0.01, zz, HX0 + 0.83, 2.26, zz + 0.045);
      bx('vis', HX0 + 0.25, 1.0, zz - 0.003, HX0 + 0.6, 1.9, zz + 0.048);
      col(HX0, zz - 0.01, HX0 + 0.85, zz + 0.055, 0, 2.26, { surface: 'wood', noNav: true });
    }
    onWall('oak', [HX0, DZ0 - 0.07], [HX0, DZ0], [1, 0], 0, 2.37, 0.03);
    onWall('oak', [HX0, DZ1], [HX0, DZ1 + 0.07], [1, 0], 0, 2.37, 0.03);
    onWall('oak', [HX0, DZ0 - 0.07], [HX0, DZ1 + 0.07], [1, 0], 2.3, 2.37, 0.03);
    exitSign(HX0, 2.75, (DZ0 + DZ1) / 2, [1, 0]);
    yield;
    // three sliding whiteboards under the projection screen (i03), chalk trays
    for (const dx of [-3.65, 0, 3.65]) {
      const x = TCX + dx;
      onWall('steel', [x - 1.76, HZ1], [x + 1.76, HZ1], [0, -1], 0.86, 2.24, 0.03);
      cell(x, 1.55, HZ1 - 0.032, 3.4, 1.26, [0, 0, -1], LL_ATLAS.board);
      onWall('steel', [x - 1.7, HZ1], [x + 1.7, HZ1], [0, -1], 0.86, 0.9, 0.09);
    }
    onWall('dark', [TCX - 3.45, HZ1], [TCX + 3.45, HZ1], [0, -1], 6.32, 6.52, 0.16); // screen housing
    cell(TCX, 4.45, HZ1 - 0.05, 6.6, 3.7, [0, 0, -1], LL_ATLAS.screen, 'screenL');
    bx('lightS', HX0 + 0.4, HC - 0.03, HZ1 - 1.4, HX1 - 0.4, HC - 0.01, HZ1 - 1.2); // the wash light over the boards
    // lectern and the instructor's desk on the stage
    bx('oak', 24.7, 0, 36.9, 25.3, 1.08, 37.4);
    bx('oak', 24.62, 1.08, 36.84, 25.38, 1.13, 37.46);
    col(24.62, 36.84, 25.38, 37.46, 0, 1.13, { surface: 'wood' });
    bx('laminate', 29.3, 0.72, 36.6, 31.7, 0.76, 37.4);
    bx('oak', 29.32, 0.05, 36.62, 31.68, 0.72, 36.66);
    for (const x of [29.38, 31.62]) bx('steel', x - 0.03, 0, 36.62, x + 0.03, 0.72, 37.38);
    bx('dark', 30.1, 0.76, 36.9, 30.6, 1.1, 36.94); // monitor
    col(29.3, 36.6, 31.7, 37.4, 0, 0.76, { surface: 'wood' });
    skirt([HX0, HZ1], [HX1, HZ1], [0, -1], [], HC);
    skirt([HX0, 34.6], [HX0, HZ1], [1, 0], [[DZ0 - 0.08, DZ1 + 0.08]], 0);
    skirt([HX1, 34.6], [HX1, HZ1], [-1, 0], [], 0);
    for (let x = 21.5; x <= 34.01; x += 2.5)
      for (let z = 23; z <= 38.01; z += 2.6) troffer(x, z, HC, 'x');
    K.lightPool(TCX, 37.2, 3.4, { intensity: 0.08, sx: 2.0, sz: 0.8 });
  }
  yield;

  // =============================== LILY 1105: the tiers, the aisles' half steps ===============================
  {
    const SEG = 16,
      CU = (v = 1) => [slotUV(3, 0, 0), slotUV(3, 1, 0), slotUV(3, 1, v), slotUV(3, 0, v)];
    const sbox = (x0, y0, z0, x1, y1, z1) => {
      // a concrete block on the sheet (top, stage-facing front, ends)
      tq('floorS', 'conc', [x0, y1, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, [0, 1, 0], x0, z0);
      tq('floorS', 'conc', [x0, y0, z1], [1, 0, 0], [0, 1, 0], x1 - x0, y1 - y0, [0, 0, 1], x0, y0);
      tq(
        'floorS',
        'conc',
        [x0, y0, z0],
        [0, 0, 1],
        [0, 1, 0],
        z1 - z0,
        y1 - y0,
        [-1, 0, 0],
        z0,
        y0,
      );
      tq('floorS', 'conc', [x1, y0, z0], [0, 0, 1], [0, 1, 0], z1 - z0, y1 - y0, [1, 0, 0], z0, y0);
    };
    for (let k = 0; k < NT; k++) {
      const r0 = llTierR(k),
        r1 = llTierR(k + 1),
        top = llTierTop(k),
        y0 = k ? llTierTop(k - 1) : 0,
        last = k === NT - 1;
      const t0 = tAt(HX0, r0),
        t1 = tAt(HX1, r0),
        th = (i) => t0 + ((t1 - t0) * i) / SEG;
      const out = (t) => {
        const p = arc(r1, t);
        return [clampX(p[0]), last ? HZ0 : p[1]];
      };
      for (let i = 0; i < SEG; i++) {
        const ta = th(i),
          tb = th(i + 1),
          a = arc(r0, ta),
          b = arc(r0, tb),
          c = out(tb),
          d = out(ta),
          tm = (ta + tb) / 2;
        qn(
          'floorS',
          [a[0], top, a[1]],
          [b[0], top, b[1]],
          [c[0], top, c[1]],
          [d[0], top, d[1]],
          [0, 1, 0],
          CU(),
        );
        qn(
          'floorS',
          [a[0], y0, a[1]],
          [b[0], y0, b[1]],
          [b[0], top, b[1]],
          [a[0], top, a[1]],
          [-Math.sin(tm), 0, Math.cos(tm)],
          CU((top - y0) / 1.5),
        );
        if (i % 2)
          K.collide([arc(r0, th(i - 1)), b, c, out(th(i - 1))], 0, top, {
            surface: 'concrete',
            noNav: k > 0,
          });
      }
      for (const [xa, xb] of [
        [HX0, 21.0],
        [27.4, 28.7],
        [34.3, HX1],
      ]) {
        // aisles: nosings, half steps on the high tiers
        const xm = (xa + xb) / 2,
          zf = TCZ - Math.sqrt(r0 * r0 - (xm - TCX) ** 2);
        bx('dark', xa, top - 0.025, zf - 0.005, xb, top + 0.004, zf + 0.035);
        if (k >= 6) {
          const h = llTierTop(k - 1) + 0.16;
          sbox(xa, y0, zf - 0.15, xb, h, zf + 0.5);
          bx('dark', xa, h - 0.025, zf + 0.47, xb, h + 0.004, zf + 0.505);
          col(xa, zf - 0.15, xb, zf + 0.5, 0, h, { surface: 'concrete', noNav: true });
        }
      }
      yield;
    }
  }
  yield;

  // =============================== LILY 1105: the table rows, the seat list ===============================
  const seats = [];
  for (let k = 0; k < NT; k++) {
    const r = llTierR(k),
      top = llTierTop(k);
    for (const [xa, xb] of [
      [21.0, 27.4],
      [28.7, 34.3],
    ]) {
      const rt = r + 0.245,
        ta = tAt(xa, rt),
        tb = tAt(xb, rt),
        n = Math.max(1, Math.round(((tb - ta) * rt) / 1.7));
      for (let i = 0; i < n; i++) {
        const s0 = ta + ((tb - ta) * i) / n,
          s1 = ta + ((tb - ta) * (i + 1)) / n,
          tm = (s0 + s1) / 2,
          len = 2 * rt * Math.sin((s1 - s0) / 2),
          u = [Math.cos(tm), Math.sin(tm)];
        const c = arc(rt, tm),
          m = arc(r + 0.04, tm);
        rb('laminate', c[0], top + 0.735, c[1], len, 0.03, 0.45, -tm);
        rb('oak', m[0], top + 0.51, m[1], len, 0.42, 0.02, -tm);
        for (const e of [-1, 1]) {
          const o = e * (len / 2 - 0.08);
          rb('steel', c[0] + u[0] * o, top + 0.36, c[1] + u[1] * o, 0.04, 0.72, 0.4, -tm);
        }
        const band = (ra, rb2) => {
          const h = len / 2,
            A = arc(ra, tm),
            Bp = arc(rb2, tm);
          return [
            [A[0] - u[0] * h, A[1] - u[1] * h],
            [A[0] + u[0] * h, A[1] + u[1] * h],
            [Bp[0] + u[0] * h, Bp[1] + u[1] * h],
            [Bp[0] - u[0] * h, Bp[1] - u[1] * h],
          ];
        };
        K.collide(band(r + 0.02, r + 0.47), top, top + 0.75, { surface: 'wood', noNav: true });
        K.collide(band(r + 0.47, r + 1.0), top, top + 0.48, { surface: 'wood', noNav: true });
      }
      if (!dry) {
        const rs = r + 0.8,
          sa = tAt(xa + 0.1, rs),
          sb = tAt(xb - 0.1, rs),
          ns = Math.floor(((sb - sa) * rs) / 0.62);
        for (let i = 0; i < ns; i++) {
          const t = sa + ((sb - sa) * (i + 0.5)) / ns,
            p = arc(rs, t);
          seats.push([p[0], top, p[1], Math.atan2(-Math.cos(t), -Math.sin(t))]);
        }
      }
    }
    yield;
  }

  // =============================== lights (8; dry pass only) ===============================
  K.light(-6.5, 3.0, 8.5, { intensity: 12, distance: 12, color: 0xfff1dc });
  K.light(6.5, 3.0, 8.5, { intensity: 12, distance: 12, color: 0xfff1dc });
  K.light(0, 3.2, 4.5, { intensity: 10, distance: 10, color: 0xfff1dc });
  K.light(-30, 2.6, 11.4, { intensity: 10, distance: 14, color: 0xf6f4ee });
  K.light(12, 2.6, 26, { intensity: 10, distance: 14, color: 0xf6f4ee });
  K.light(24, 6.4, 30, { intensity: 20, distance: 16, color: 0xf6f4ee });
  K.light(32, 6.4, 30, { intensity: 20, distance: 16, color: 0xf6f4ee });
  K.light(TCX, 6.0, 37.5, { intensity: 16, distance: 12, color: 0xfff6ea });
  return { seats };
}

/** one stacking chair (local: the sitter faces +x), vertex colours */
function chairGeometry(mat) {
  const Bf = new Buf(mat, true),
    K0 = [0.06, 0.06, 0.065],
    SHc = [0.13, 0.135, 0.15];
  const box = (x0, y0, z0, x1, y1, z1, col) => {
    const P = (x, y, z) => [x, y, z];
    Bf.q(P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), 1, 1, null, col); // top
    Bf.q(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), 1, 1, null, col); // +x
    Bf.q(P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), P(x0, y0, z0), 1, 1, null, col); // -x
    Bf.q(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), 1, 1, null, col); // +z
    Bf.q(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), 1, 1, null, col); // -z
  };
  box(-0.25, 0.0, -0.025, 0.25, 0.04, 0.025, K0);
  box(-0.025, 0.0, -0.25, 0.025, 0.04, 0.25, K0);
  box(-0.03, 0.04, -0.03, 0.03, 0.42, 0.03, K0);
  box(-0.22, 0.42, -0.23, 0.22, 0.49, 0.23, SHc);
  box(-0.28, 0.5, -0.22, -0.23, 0.92, 0.22, SHc);
  return Bf;
}
/** the hall's chairs as one InstancedMesh (seat list [x, y, z, yaw] from lillyPlan's mesh pass, local) */
export function lillySeats(seats, mat) {
  const Bf = chairGeometry(mat),
    m = Bf.mesh(),
    g = m.geometry;
  const im = new InstancedMesh(g, mat, seats.length),
    M = new Matrix4();
  seats.forEach(([x, y, z, yaw], i) => {
    im.setMatrixAt(i, M.makeRotationY(yaw).setPosition(x, y, z));
  });
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere?.();
  im.castShadow = false;
  im.receiveShadow = false;
  im.name = 'lilly-1105-seats';
  im.userData.tris = Bf.tris * seats.length;
  return im;
}
