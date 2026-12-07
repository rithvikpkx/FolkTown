// Herbert C. Brown Laboratory of Chemistry (BRWN), ground-floor interior: the main south entrance under the centre tower,
// corridor 1H02 north to the cross corridor 1H01, corridor 1H03 on to the north doors, and lecture hall BRWN 1154 (76 seats,
// a chemistry demonstration bench). Built in code on the interior kit (createInterior, world frame: origin [0, 0], yaw 0,
// baseY 0, so local = world). The plan is a generator: a dry pass in brown.js makes the colliders, lights and nav eagerly;
// the meshes are built lazily (interior.build) in time slices.
// Layout and sources: reference/hifi-v2/interiors/brown/layout-spec.md (1154 from the architect's renovation photos and the
// Registrar's seating chart; rooms and doors read off the campus floor plan; the corridor finishes inferred).
import { InstancedMesh, Matrix4 } from 'three';
import { Buf, std } from './common.js';
import { ctex, cv, hasDOM, T } from './g3-southwest-kit.js';

/** plan constants (world metres; floors at y 0.05) */
export const BI = {
  FY: 0.05, // finished floor
  CY: 3.0, // corridor ceilings
  RY: 4.15, // 1154 deck
  CL: 3.4, // 1154 acoustic cloud
  // clear rects x0, z0, x1, z1: cross corridor 1H01, entrance corridor 1H02, north corridor 1H03, lecture hall 1154
  H1: [173.0, 76.85, 199.5, 79.95],
  H2: [183.0, 79.95, 186.0, 93.7],
  H3: [183.0, 64.3, 186.0, 76.85],
  R: [186.2, 65.95, 195.85, 76.55],
  ED: [183.4, 185.6], // main entrance doors (x) in the recess plane z 93.7
  EZ: 93.7,
  RD: [
    [188.1, 189.0],
    [193.0, 193.9],
  ], // 1154 back doors (x) in the corridor wall z 76.7
  ND: [66.2, 67.15], // 1154 north-west door (z) from 1H03, wall x 186.0 .. 186.75
  XC: 190.5, // seating centre
  // tiers D..H: front edge z, top y (rows A..C on the flat floor)
  TZ: [70.55, 71.5, 72.4, 73.3, 74.2],
  TY: [0.19, 0.33, 0.47, 0.61, 0.75],
  ZH: 75.25, // row H back edge / landings
  ST: [188.5, 193.45], // aisle stairs up from the landings (centre x, 0.9 wide)
};
/** rooms for the collider cut in brown.js: clear rect + ceiling */
export const BROWN_ROOMS = [
  [...BI.H1, BI.CY],
  [...BI.H2, BI.CY],
  [...BI.H3, BI.CY],
  [...BI.R, 4.2],
];
/** openings through the linings (x0, z0, x1, z1, top): a floor and a proxy over each in the cut */
export const BROWN_HOLES = [
  [BI.ED[0], BI.EZ, BI.ED[1], 95.1, BI.CY],
  ...BI.RD.map(([a, b]) => [a, BI.R[3], b, BI.H1[1], 2.3]),
  [186.0, BI.ND[0], BI.R[0], BI.ND[1], 2.3],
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

// ---------------------------------------------------------------------------------------------------------------------------
// canvases (each tiles once per period metres; the kit's uvs are metric)
const PER = { vct: 0.61, rubber: 1.0, acoustic: 0.6, block: 0.8 };
function vctCanvas() {
  // 12 in vinyl composition tile, 2 x 2 per tile period: cream with grey / tan chips, one tile a shade warmer, thin joints
  const N = 256,
    c = cv(N, N),
    g = c.getContext('2d'),
    r = rng(19),
    h = N / 2;
  for (const [x, y, col] of [
    [0, 0, '#d9d2c2'],
    [h, 0, '#d2cab8'],
    [0, h, '#d0c8b6'],
    [h, h, '#d8d0bf'],
  ]) {
    g.fillStyle = col;
    g.fillRect(x, y, h, h);
  }
  for (const [st, n] of [
    ['rgba(150,142,128,0.35)', 2200],
    ['rgba(240,236,226,0.45)', 1500],
    ['rgba(120,104,80,0.25)', 700],
  ]) {
    g.fillStyle = st;
    g.beginPath();
    for (let k = 0; k < n; k++) g.rect(r() * N, r() * N, 1 + r() * 3, 1 + r() * 1.5);
    g.fill();
  }
  g.fillStyle = 'rgba(90,84,74,0.35)';
  for (const p of [0, h]) {
    g.fillRect(p, 0, 1, N);
    g.fillRect(0, p, N, 1);
  }
  return c;
}
function rubberCanvas() {
  // speckled grey rubber sheet (the hall floor, tiers and stairs)
  const N = 256,
    c = cv(N, N),
    g = c.getContext('2d'),
    r = rng(23);
  g.fillStyle = '#6d6f70';
  g.fillRect(0, 0, N, N);
  for (const [st, n] of [
    ['rgba(40,42,44,0.45)', 2600],
    ['rgba(170,170,166,0.4)', 2200],
    ['rgba(230,228,220,0.35)', 700],
  ]) {
    g.fillStyle = st;
    g.beginPath();
    for (let k = 0; k < n; k++) g.rect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 2);
    g.fill();
  }
  return c;
}
function acousticCanvas() {
  // one 2 x 2 ft lay-in tile: off-white with fissures, the grid's tee at its edge
  const N = 256,
    c = cv(N, N),
    g = c.getContext('2d'),
    r = rng(41);
  g.fillStyle = '#e9e6df';
  g.fillRect(0, 0, N, N);
  g.lineWidth = 1;
  for (const al of [0.2, 0.3, 0.4]) {
    g.strokeStyle = `rgba(120,116,108,${al})`;
    g.beginPath();
    for (let k = 0; k < 467; k++) {
      const x = r() * N,
        y = r() * N,
        a = r() * Math.PI,
        l = 2 + r() * 6;
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    g.stroke();
  }
  g.fillStyle = '#f6f5f2';
  g.fillRect(0, 0, N, 5);
  g.fillRect(0, 0, 5, N);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(0, 5, N, 1);
  g.fillRect(5, 0, 1, N);
  return c;
}
function blockCanvas() {
  // painted concrete block, 400 x 200 mm in running bond (0.8 m = 2 blocks x 4 courses), struck joints, off-white paint
  const N = 256,
    c = cv(N, N),
    g = c.getContext('2d'),
    r = rng(53),
    bw = N / 2,
    bh = N / 4;
  g.fillStyle = '#e8e2d4';
  g.fillRect(0, 0, N, N);
  for (const st of ['rgba(255,255,250,0.25)', 'rgba(120,108,90,0.14)']) {
    g.fillStyle = st;
    g.beginPath();
    for (let k = 0; k < 1300; k++) g.rect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(110,100,84,0.42)';
  for (let j = 0; j < 4; j++) {
    g.fillRect(0, j * bh, N, 2);
    const off = j % 2 ? bw / 2 : 0;
    for (let x = off; x < N + 1; x += bw) g.fillRect(x % N, j * bh, 2, bh);
  }
  return c;
}

// the board / sign atlas (1024 x 512)
const AW = 1024,
  AH = 512;
export const BROWN_ATLAS = {
  board: [0, 0, 1024, 200],
  slide: [0, 200, 400, 222],
  ptable: [400, 200, 300, 170],
  dir: [700, 200, 190, 222],
  exit: [890, 200, 134, 56],
  wheel: [890, 256, 64, 56],
  flyers: Array.from({ length: 4 }, (_, i) => [400 + i * 75, 370, 75, 52]),
};
export const BROWN_SIGNS = [
  '1154',
  '1154A',
  '1H01',
  '1H02',
  '1H03',
  'STAIR',
  '1151',
  '1147',
  '1155',
  '1160',
  '1161',
  '1144A',
  '1144F',
  '1152',
  '1145',
  'ELEV',
];
const signCell = (t) => {
  const i = Math.max(0, BROWN_SIGNS.indexOf(t));
  return [(i % 8) * 128, 424 + Math.floor(i / 8) * 44, 128, 44];
};
function atlasSteps() {
  const c = cv(AW, AH),
    g = c.getContext('2d'),
    r = rng(71);
  g.fillStyle = '#20262c';
  g.fillRect(0, 0, AW, AH);
  // the first fillText in a font loads it (~4 ms each): one step per font on a scratch canvas first
  const steps = [
    'italic 22px serif',
    '17px serif',
    'bold 18px sans-serif',
    'bold 13px sans-serif',
  ].map((f) => () => {
    const p = cv(8, 8).getContext('2d');
    p.font = f;
    p.fillText('Ag', 0, 6);
  });
  // chalkboard (20 ft, one cell): black slate, chalk dust, a general-chemistry lecture
  const [bx0, by0, bw0, bh0] = BROWN_ATLAS.board;
  steps.push(() => {
    g.fillStyle = '#25292a';
    g.fillRect(bx0, by0, bw0, bh0);
    for (const al of [0.04, 0.07, 0.1]) {
      g.fillStyle = `rgba(230,234,230,${al})`;
      g.beginPath();
      for (let k = 0; k < 260; k++)
        g.rect(bx0 + r() * bw0, by0 + r() * bh0, 2 + r() * 18, 1 + r() * 4);
      g.fill();
    }
  });
  steps.push(() => {
    g.fillStyle = 'rgba(240,242,236,0.85)';
    g.font = 'italic 22px serif';
    const cols = [
      ['CHM 11500   Exam 2 Thu', 'PV = nRT', 'R = 0.08206 L atm/mol K', 'n = m / M'],
      ['Ka = [H+][A-] / [HA]', 'pH = -log[H+]', 'pH = pKa + log([A-]/[HA])', 'Kw = 1.0 x 10^-14'],
      ['dG = dH - TdS', 'dG° = -RT ln K', '2 H2 + O2 -> 2 H2O', 'E = E° - (RT/nF) ln Q'],
    ];
    cols.forEach((col, i) => {
      col.forEach((t, j) => {
        g.fillText(t, bx0 + 24 + i * 340 + (j % 2) * 12, by0 + 40 + j * 44);
      });
    });
  });
  // projected slide
  steps.push(() => {
    const [x, y, w, h] = BROWN_ATLAS.slide;
    g.fillStyle = '#f4f3ee';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#8e6f3e';
    g.fillRect(x, y, w, 30);
    g.fillStyle = '#ffffff';
    g.font = 'bold 18px sans-serif';
    g.fillText('CHM 11500  ·  Acid-Base Equilibria', x + 12, y + 21);
    g.fillStyle = '#222';
    g.font = '17px serif';
    [
      'Weak acid:  HA + H2O <-> H3O+ + A-',
      '      Ka = [H3O+][A-] / [HA]',
      'Acetic acid:  Ka = 1.8 x 10^-5',
      '      0.10 M  ->  pH = 2.87',
    ].forEach((t, j) => {
      g.fillText(t, x + 18, y + 64 + j * 34);
    });
    // titration curve
    g.strokeStyle = '#2b5f8a';
    g.lineWidth = 2;
    g.beginPath();
    for (let k = 0; k <= 40; k++) {
      const px = x + 290 + k * 2.4,
        py = y + 200 - 70 / (1 + Math.exp(-(k - 22) / 2.2)) - k * 0.4;
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
  });
  // periodic table poster: block colours by group, no lettering at this size
  steps.push(() => {
    const [x, y, w, h] = BROWN_ATLAS.ptable;
    g.fillStyle = '#f2efe6';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#1d3c6e';
    g.font = 'bold 13px sans-serif';
    g.fillText('PERIODIC TABLE OF THE ELEMENTS', x + 34, y + 15);
    const cw = 15.5,
      ch = 15,
      ox = x + 10,
      oy = y + 22;
    const col = (gp, p) => {
      if (gp === 1) return p === 1 ? '#9ec6e8' : '#f08a6a';
      if (gp === 2) return '#f6c36a';
      if (gp <= 12) return '#f3a7b3';
      if (gp === 18) return '#b9a6e0';
      if (gp === 17) return '#e8e07a';
      return gp - 12 >= p - 1 ? '#9ed39a' : '#c7c7c7';
    };
    for (let p = 1; p <= 7; p++)
      for (let gp = 1; gp <= 18; gp++) {
        if (p === 1 && gp > 1 && gp < 18) continue;
        if (p <= 3 && gp > 2 && gp < 13) continue;
        g.fillStyle = col(gp, p);
        g.fillRect(ox + (gp - 1) * cw, oy + (p - 1) * ch, cw - 1.5, ch - 1.5);
      }
    for (let row = 0; row < 2; row++) {
      g.fillStyle = row ? '#e6b98f' : '#f0d08f';
      for (let k = 0; k < 15; k++)
        g.fillRect(ox + (2.5 + k) * cw, oy + (7.4 + row) * ch, cw - 1.5, ch - 1.5);
    }
  });
  // lobby directory (floors and room numbers only)
  steps.push(() => {
    const [x, y, w, h] = BROWN_ATLAS.dir;
    g.fillStyle = '#1d2228';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#c9a85a';
    g.fillRect(x, y, w, 26);
    g.fillStyle = '#111';
    g.font = 'bold 13px sans-serif';
    g.fillText('BROWN LABORATORY', x + 10, y + 18);
    g.fillStyle = '#e8e6e0';
    g.font = '17px serif';
    [
      'FLOOR 1',
      '  1154  Lecture Hall',
      '  1140 - 1161',
      '  Elevators · Stairs',
      'FLOORS 2 - 5',
      '  Laboratories',
      '  Offices',
      'WETHERILL  West',
    ].forEach((t, j) => {
      g.fillText(t, x + 8, y + 50 + j * 21);
    });
  });
  // EXIT, wheelchair symbol
  steps.push(() => {
    const [x, y, w, h] = BROWN_ATLAS.exit;
    g.fillStyle = '#16120f';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#ff3b2a';
    g.font = 'bold 18px sans-serif';
    g.save();
    g.translate(x + w / 2, y + 40);
    g.scale(2, 1.9);
    g.textAlign = 'center';
    g.fillText('EXIT', 0, 0);
    g.restore();
    g.textAlign = 'left';
    const [wx, wy, ww, wh] = BROWN_ATLAS.wheel;
    g.fillStyle = '#1f5fa8';
    g.fillRect(wx, wy, ww, wh);
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(wx + 30, wy + 34, 12, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(wx + 30, wy + 11, 4, 0, Math.PI * 2);
    g.fill();
  });
  // flyers for the corridor boards
  steps.push(() => {
    BROWN_ATLAS.flyers.forEach(([x, y, w, h], i) => {
      const hue = [44, 205, 0, 120][i];
      g.fillStyle = `hsl(${hue},45%,86%)`;
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle = `hsl(${hue},55%,35%)`;
      g.fillRect(x + 6, y + 6, w - 12, 9);
      g.fillStyle = 'rgba(40,40,40,0.6)';
      for (let k = 0; k < 4; k++) g.fillRect(x + 7, y + 21 + k * 7, w - 14 - (k % 3) * 8, 3);
    });
  });
  // room signs: dark bronze plate, cream letters (two steps of eight)
  for (const half of [0, 1])
    steps.push(() => {
      for (const t of BROWN_SIGNS.slice(half * 8, half * 8 + 8)) {
        const [x, y, w, h] = signCell(t);
        g.fillStyle = '#3a3128';
        g.fillRect(x + 2, y + 2, w - 4, h - 4);
        g.fillStyle = '#efe6d2';
        g.font = 'bold 18px sans-serif';
        g.save();
        g.translate(x + w / 2, y + h / 2 + 9);
        g.scale(1.45, 1.45);
        g.textAlign = 'center';
        g.fillText(t, 0, 0);
        g.restore();
        g.textAlign = 'left';
      }
    });
  return { c, steps };
}

// staged painters ({ c, steps }): interior.warm paints one step per item (brownWarm), the material's first read finishes the rest
const staged = {};
const stage = (k, mk) => {
  staged[k] ??= mk();
  return staged[k];
};
const finish = (k, mk) => () => {
  const s = stage(k, mk);
  while (s.steps.length) s.steps.shift()();
  return s.c;
};
const STAGED = [['atlas', atlasSteps, 13]];
/** interior.warm items ahead of the materials: one painter step each (≤ ~3 ms), in order */
export function brownWarm() {
  if (!hasDOM) return [];
  const out = [];
  for (const [k, mk, n] of STAGED)
    for (let i = 0; i < n; i++)
      out.push(() => {
        stage(k, mk).steps.shift()?.();
      });
  return out;
}
const cache = {};
const tex = (k, mk) => {
  if (!cache[k]) {
    cache[k] = ctex(mk());
    if (PER[k]) cache[k].repeat.set(1 / PER[k], 1 / PER[k]);
  }
  return cache[k];
};
const lazyMats = (defs) => {
  const o = {},
    c = {};
  for (const k of Object.keys(defs))
    Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
};
/** interior materials (lazy: each property builds its material, and its canvas, on first read: interior.warm) */
export function brownInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => {
    const s = std({ color, roughness, ...o });
    s.userData.interior = true;
    s.userData.lampLit = true;
    return s;
  };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const canvas = (k, mk, base, rough, o = {}) => {
    const t = hasDOM ? tex(k, mk) : null;
    const s = m(t ? 0xffffff : base, rough, o);
    if (t) s.map = t;
    return s;
  };
  const atlas = (ei) => {
    const t = hasDOM ? tex('atlas', finish('atlas', atlasSteps)) : null;
    const s = m(
      t ? 0xffffff : 0x2a2e34,
      0.6,
      t ? { emissive: 0xffffff, emissiveIntensity: ei, emissiveMap: t } : {},
    );
    if (t) s.map = t;
    return s;
  };
  const paint = { emissive: 0xfff2e2, emissiveIntensity: 0.06, envMapIntensity: 0.06 };
  return lazyMats({
    vct: () => canvas('vct', vctCanvas, 0xd6cebd, 0.35, { envMapIntensity: 0.4 }),
    rubber: () => canvas('rubber', rubberCanvas, 0x6d6f70, 0.8, { envMapIntensity: 0.1 }),
    acoustic: () =>
      canvas('acoustic', acousticCanvas, 0xe9e6df, 0.95, {
        emissive: 0xfff4e6,
        emissiveIntensity: 0.12,
        envMapIntensity: 0.04,
      }),
    block: () => canvas('block', blockCanvas, 0xe8e2d4, 0.9, paint),
    oak: () => {
      const t = hasDOM ? T('hifi/univ/oak.jpg') : null;
      const s = m(t ? 0xffffff : 0xb98a52, 0.5);
      if (t) {
        s.map = t;
        t.repeat.set(1 / 1.2, 1 / 1.2);
      }
      return s;
    },
    atlas: () => atlas(0.12),
    screenL: () => atlas(0.8), // projected slide, EXIT signs: the same atlas, self-lit
    tile: () => m(0xc8b48c, 0.3, { envMapIntensity: 0.35 }), // buff glazed wainscot
    paint: () => m(0xeee9de, 0.9, paint), // 1154 walls
    taupe: () => m(0x8a7d70, 0.85),
    fabricG: () => m(0x7d857a, 0.97), // grey-green fabric band
    panel: () => m(0xb89a72, 0.92), // tan acoustic panels
    deck: () => m(0x1c1d1f, 0.9), // black open deck
    orange: () => m(0xc8641e, 0.55),
    epoxy: () => m(0x141516, 0.25, { envMapIntensity: 0.5 }),
    tint: () => m(0x2c3a42, 0.12, { metalness: 0.4, envMapIntensity: 0.9 }), // the north vestibule doors' glass
    dark: () => m(0x23262a, 0.6),
    steel: () => m(0xb4b8bc, 0.35, { metalness: 0.7 }),
    bronze: () => m(0x4a3a2a, 0.4, { metalness: 0.6 }),
    lightS: () => emi(0xfff6e8, 1.5),
    none: () => {
      const s = m(0, 1);
      s.visible = false; // openings whose glass / frame / reveals the shell draws: the build drops these meshes
      return s;
    },
    chairV: () => m(0xffffff, 0.75, { vertexColors: true }),
  });
}

// ---------------------------------------------------------------------------------------------------------------------------
/**
 * The interior on kit K (createInterior, origin [0, 0], yaw 0, baseY 0: local = world). dry: colliders, lights, nav and
 * camera boxes only (the eager pass in brown.js); otherwise geometry only (the lazy build), returning
 * { seats: [[x, y, z, leftHanded]] } for brownSeats. A generator: it yields between parts and every few rows so the lazy
 * build stays inside its slice budget.
 */
export function* brownPlan(K, dry) {
  const { FY, CY, RY, CL, XC, TZ, TY, ZH } = BI;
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
  // horizontal rect (metric uvs), vertical quad a..b ([x, z]) facing n ([x, z])
  const hq = (k, x0, z0, x1, z1, y, up) =>
    qn(
      k,
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
      [0, up ? 1 : -1, 0],
      [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
    );
  const vq = (k, a, b, y0, y1, n) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    qn(
      k,
      [a[0], y0, a[1]],
      [b[0], y0, b[1]],
      [b[0], y1, b[1]],
      [a[0], y1, a[1]],
      [n[0], 0, n[1]],
      [
        [0, y0],
        [L, y0],
        [L, y1],
        [0, y1],
      ],
    );
  };
  // atlas quad centred at c, w x h, facing n ([x, 0, z])
  const cellUV = ([x, y, cw, ch]) => {
    const u0 = x / AW,
      u1 = (x + cw) / AW,
      v1 = 1 - y / AH,
      v0 = 1 - (y + ch) / AH;
    return [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];
  };
  const cell = (cx, cy, cz, w, h, n, c, k = 'atlas') => {
    const r = [n[2], 0, -n[0]],
      hw = w / 2,
      hh = h / 2,
      P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, cellUV(c));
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
  // runs of an axis wall face between openings ([c0, c1] along the wall's axis): f(p0, p1) per run
  const runs = (a, b, cs, f) => {
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1,
      lo = Math.min(a[ax], b[ax]),
      hi = Math.max(a[ax], b[ax]),
      at = (s) => (ax === 0 ? [s, a[1]] : [a[0], s]);
    let s = lo;
    for (const [c0, c1] of [...cs].sort((p, q) => p[0] - q[0])) {
      if (c0 > s + 0.02) f(at(s), at(Math.min(c0, hi)));
      s = Math.max(s, c1);
    }
    if (hi > s + 0.02) f(at(s), at(hi));
  };
  // corridor face: dark base, buff glazed-tile wainscot to 1.2 m with a dark cap
  const dado = (a, b, n, cs = []) =>
    runs(a, b, cs, (p, q) => {
      onWall('dark', p, q, n, FY, FY + 0.1, 0.014);
      onWall('tile', p, q, n, FY + 0.1, 1.2, 0.008);
      onWall('dark', p, q, n, 1.2, 1.24, 0.016);
    });
  const skirt = (a, b, n, cs = []) =>
    runs(a, b, cs, (p, q) => {
      onWall('dark', p, q, n, FY, FY + 0.1, 0.014);
    });
  // 2 x 4 troffer flush with a ceiling at y (long axis along ax)
  const troffer = (x, z, y, ax = 'z') => {
    const hx = ax === 'z' ? 0.29 : 0.59,
      hz = ax === 'z' ? 0.59 : 0.29;
    bx('lightS', x - hx, y - 0.02, z - hz, x + hx, y, z + hz);
    bx(
      'steel',
      x - hx - 0.025,
      y - 0.012,
      z - hz - 0.025,
      x + hx + 0.025,
      y - 0.002,
      z + hz + 0.025,
    );
  };
  // closed door on an axis wall face at p ([x, z], centre), n into the room: oak leaf in a steel frame, sign beside it
  const closedDoor = (p, n, w = 0.92, h = 2.15, t = '', y = FY) => {
    const tt = [-n[1], n[0]],
      e = (s) => [p[0] + tt[0] * s, p[1] + tt[1] * s];
    onWall('steel', e(-w / 2 - 0.06), e(w / 2 + 0.06), n, y, y + h + 0.06, 0.03);
    onWall('oak', e(-w / 2), e(w / 2), n, y, y + h, 0.045);
    onWall('dark', e(w / 2 - 0.16), e(w / 2 - 0.1), n, y + 0.95, y + 1.1, 0.07); // lever
    onWall('dark', e(-0.07), e(0.07), n, y + 1.3, y + 1.9, 0.048); // vision strip
    if (t) {
      const s = e(w / 2 + 0.3);
      cell(
        s[0] + n[0] * 0.02,
        y + 1.5,
        s[1] + n[1] * 0.02,
        0.32,
        0.11,
        [n[0], 0, n[1]],
        signCell(t),
      );
    }
  };
  // pair of leaves (centre p, overall w), sign beside
  const pairDoor = (p, n, w, t = '') => {
    const tt = [-n[1], n[0]],
      h = w / 2;
    closedDoor([p[0] - tt[0] * h * 0.5, p[1] - tt[1] * h * 0.5], n, h - 0.02, 2.15);
    closedDoor([p[0] + tt[0] * h * 0.5, p[1] + tt[1] * h * 0.5], n, h - 0.02, 2.15);
    if (t) {
      const s = [p[0] + tt[0] * (h + 0.3), p[1] + tt[1] * (h + 0.3)];
      cell(
        s[0] + n[0] * 0.02,
        FY + 1.5,
        s[1] + n[1] * 0.02,
        0.32,
        0.11,
        [n[0], 0, n[1]],
        signCell(t),
      );
    }
  };
  // elevator: brushed steel doors in a dark frame, call buttons, ELEV plate above
  const elevator = (p, n) => {
    const tt = [-n[1], n[0]],
      e = (s) => [p[0] + tt[0] * s, p[1] + tt[1] * s];
    onWall('dark', e(-0.62), e(0.62), n, FY, FY + 2.28, 0.03);
    onWall('steel', e(-0.53), e(-0.01), n, FY, FY + 2.15, 0.04);
    onWall('steel', e(0.01), e(0.53), n, FY, FY + 2.15, 0.04);
    onWall('steel', e(0.78), e(0.9), n, FY + 1.0, FY + 1.25, 0.02);
    cell(
      p[0] + n[0] * 0.035,
      FY + 2.45,
      p[1] + n[1] * 0.035,
      0.32,
      0.11,
      [n[0], 0, n[1]],
      signCell('ELEV'),
    );
  };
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
      BROWN_ATLAS.exit,
      'screenL',
    );
  };
  // cork board with the four flyers on an axis face
  const board = (p0, p1, n) => {
    onWall('oak', p0, p1, n, 1.0, 1.9, 0.03);
    onWall('panel', p0, p1, n, 1.04, 1.86, 0.034, 0.002);
    const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]),
      t = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L];
    BROWN_ATLAS.flyers.forEach((f, i) => {
      const s = 0.3 + ((L - 0.6) * i) / 3;
      cell(
        p0[0] + t[0] * s + n[0] * 0.04,
        1.45 + (i % 2 ? 0.1 : -0.08),
        p0[1] + t[1] * s + n[1] * 0.04,
        0.4,
        0.28,
        [n[0], 0, n[1]],
        f,
      );
    });
  };
  const W = (a, b, o) =>
    K.wallWithOpenings(a, b, {
      thick: 0.3,
      mat: 'block',
      revealMat: 'steel',
      frameMat: 'steel',
      ...o,
    });
  const seats = [];

  // ================= corridor 1H02 and the main entrance =================
  const [h1x0, h1z0, h1x1, h1z1] = BI.H1,
    [h2x0, h2z0, h2x1, h2z1] = BI.H2,
    [h3x0, h3z0, h3x1, h3z1] = BI.H3;
  // floors: 1H01 runs 16 cm under its walls; 1H02 / 1H03 start where it stops (no overlap at the mouths)
  hq('vct', h1x0 - 0.16, h1z0 - 0.16, h1x1 + 0.16, h1z1 + 0.16, FY, true);
  hq('vct', h2x0 - 0.16, h1z1 + 0.16, h2x1 + 0.16, h2z1 + 0.16, FY, true);
  hq('vct', h3x0 - 0.16, h3z0 - 0.16, h3x1 + 0.16, h1z0 - 0.16, FY, true);
  for (const [x0, z0, x1, z1] of [BI.H1, BI.H2, BI.H3]) col(x0, z0, x1, z1, 0, FY);
  const [e0, e1] = BI.ED,
    EC = (e0 + e1) / 2,
    EW = 93.55; // the lining's centre line (93.4 .. 93.7)
  W([182.85, 80.25], [182.85, 93.4], { y1: 3.3 });
  W([186.15, 80.25], [186.15, 93.4], { y1: 3.3 });
  // entrance lining: the shell draws the recess (concrete reveals, metal transom slab); the doors stand in its plane
  W([182.7, EW], [186.3, EW], { y1: 3.3, doors: [{ u0: e0 - 182.7, u1: e1 - 182.7, y1: CY }] });
  for (const [a, b] of [
    [e0, EC],
    [EC, e1],
  ])
    K.doubleGlassDoors([a, BI.EZ - 0.08], [b, BI.EZ - 0.08], {
      y0: FY,
      y1: 2.55,
      thick: 0.1,
      frameMat: 'bronze',
    });
  bx('bronze', e0, 2.55, BI.EZ - 0.16, e1, 2.62, BI.EZ); // transom bar (the shell's slab is just outside)
  bx('bronze', EC - 0.04, FY, BI.EZ - 0.15, EC + 0.04, CY, BI.EZ - 0.01); // centre mullion
  qn(
    'glass',
    [e0, 2.62, BI.EZ - 0.08],
    [e1, 2.62, BI.EZ - 0.08],
    [e1, CY, BI.EZ - 0.08],
    [e0, CY, BI.EZ - 0.08],
    [0, 0, 1],
  );
  bx('steel', e0, 0, BI.EZ - 0.3, e1, FY + 0.006, BI.EZ); // threshold
  hq('acoustic', h2x0, h2z0, h2x1, 93.4, CY, false);
  for (const z of [82.0, 84.9, 87.8, 90.7]) troffer((h2x0 + h2x1) / 2, z, CY, 'z');
  dado([h2x0, 80.25], [h2x0, 93.4], [1, 0]);
  dado([h2x1, 80.25], [h2x1, 93.4], [-1, 0]);
  dado([h2x0, 93.4], [e0, 93.4], [0, -1]);
  dado([e1, 93.4], [h2x1, 93.4], [0, -1]);
  // west face: stair, 1151, an alcove door, 1147; the directory between
  closedDoor([h2x0, 81.6], [1, 0], 0.92, 2.15, 'STAIR');
  closedDoor([h2x0, 89.2], [1, 0], 0.92, 2.15, '1151');
  closedDoor([h2x0, 90.7], [1, 0], 0.86, 2.15);
  closedDoor([h2x0, 92.2], [1, 0], 0.92, 2.15, '1147');
  onWall('bronze', [h2x0, 85.0], [h2x0, 86.4], [1, 0], 1.0, 2.55, 0.04);
  cell(h2x0 + 0.045, 1.775, 85.7, 1.25, 1.46, [1, 0, 0], BROWN_ATLAS.dir);
  // east face: 1155, the side corridor's closed pair, a notice board, an extinguisher cabinet
  closedDoor([h2x1, 85.8], [-1, 0], 0.92, 2.15, '1155');
  pairDoor([h2x1, 90.6], [-1, 0], 1.72);
  board([h2x1, 81.4], [h2x1, 83.8], [-1, 0]);
  onWall('steel', [h2x1, 87.7], [h2x1, 88.3], [-1, 0], 0.9, 1.9, 0.1);
  onWall('dark', [h2x1, 87.76], [h2x1, 88.24], [-1, 0], 0.96, 1.84, 0.104);
  bx('orange', h2x1 - 0.2, 1.05, 87.92, h2x1 - 0.105, 1.6, 88.08); // extinguisher behind the glass
  exitSign(EC, 2.8, 93.25, [0, -1]);
  cell(h2x0 + 0.02, 2.3, 80.9, 0.32, 0.11, [1, 0, 0], signCell('1H02'));
  K.light(EC, 2.7, 84.0, { intensity: 10, distance: 10, color: 0xfff3e2 });
  K.light(EC, 2.7, 90.5, { intensity: 10, distance: 10, color: 0xfff3e2 });
  K.interior({ x0: h2x0, z0: h2z0, x1: h2x1, z1: h2z1 }, -0.3, CY + 0.1);
  yield;

  // ================= cross corridor 1H01 =================
  const zc1 = (h1z0 + h1z1) / 2;
  W([172.7, 76.7], [183.0, 76.7], { y1: 3.3 });
  W([186.0, 76.7], [199.8, 76.7], {
    y1: 4.2,
    doors: BI.RD.map(([a, b]) => ({ u0: a - 186.0, u1: b - 186.0, y1: 2.3 })),
  });
  W([172.7, 80.1], [183.0, 80.1], { y1: 3.3 });
  W([186.0, 80.1], [199.8, 80.1], { y1: 3.3 });
  W([172.85, h1z0], [172.85, h1z1], { y1: 3.3 });
  W([199.65, h1z0], [199.65, h1z1], { y1: 3.3 });
  for (const [a, b] of BI.RD) bx('steel', a, 0, 76.55, b, FY + 0.006, 76.85);
  // 1154 doors: oak leaves propped open into the corridor (hinged on the outer jambs)
  for (const hx of [BI.RD[0][0] + 0.03, BI.RD[1][1] - 0.03]) {
    bx('oak', hx - 0.025, FY + 0.01, 76.86, hx + 0.025, FY + 2.22, 77.74);
    bx('dark', hx - 0.03, FY + 1.3, 77.35, hx + 0.03, FY + 1.95, 77.5); // vision lite
    bx('steel', hx - 0.035, FY + 0.95, 77.55, hx + 0.035, FY + 1.05, 77.65); // pull
    col(hx - 0.03, 76.86, hx + 0.03, 77.74, 0, FY + 2.22, { noNav: true });
  }
  hq('acoustic', h1x0, h1z0, h1x1, h1z1, CY, false);
  for (let x = h1x0 + 1.5; x < h1x1 - 0.8; x += 2.4)
    if (x < h2x0 - 0.3 || x > h2x1 + 0.3) troffer(x, zc1, CY, 'x');
  troffer(EC, zc1, CY, 'x');
  const RDc = BI.RD.map(([a, b]) => [a, b]);
  dado([h1x0, h1z0], [h3x0, h1z0], [0, 1]);
  dado([h3x1, h1z0], [h1x1, h1z0], [0, 1], RDc);
  dado([h1x0, h1z1], [h2x0, h1z1], [0, -1]);
  dado([h2x1, h1z1], [h1x1, h1z1], [0, -1]);
  dado([h1x0, h1z0], [h1x0, h1z1], [1, 0]);
  dado([h1x1, h1z0], [h1x1, h1z1], [-1, 0]);
  // north face: a notice board, the mailbox bank and drop, 1154 signs, the periodic table, 1160
  board([174.0, h1z0], [176.6, h1z0], [0, 1]);
  onWall('bronze', [177.1, h1z0], [180.1, h1z0], [0, 1], 0.95, 1.95, 0.05);
  for (let y = 1.15; y < 1.9; y += 0.2)
    onWall('dark', [177.15, h1z0], [180.05, h1z0], [0, 1], y, y + 0.015, 0.054);
  for (let x = 177.6; x < 180.0; x += 0.5)
    onWall('dark', [x, h1z0], [x + 0.015, h1z0], [0, 1], 0.97, 1.93, 0.054);
  onWall('steel', [181.9, h1z0], [182.6, h1z0], [0, 1], 0.9, 1.4, 0.12);
  onWall('dark', [182.0, h1z0], [182.5, h1z0], [0, 1], 1.25, 1.29, 0.124);
  for (const [a, b] of BI.RD) {
    const s = a === BI.RD[0][0] ? b + 0.3 : a - 0.3;
    cell(s, 1.55, h1z0 + 0.02, 0.32, 0.11, [0, 0, 1], signCell('1154'));
    exitSign((a + b) / 2, 2.55, h1z0, [0, 1]);
  }
  onWall('oak', [190.35, h1z0], [192.05, h1z0], [0, 1], 1.08, 2.08, 0.02);
  cell(191.2, 1.58, h1z0 + 0.025, 1.6, 0.9, [0, 0, 1], BROWN_ATLAS.ptable);
  pairDoor([197.25, h1z0], [0, 1], 1.72, '1160');
  // south face: restroom, elevators, 1145, the stair pair, a third elevator, a door, 1161, a fountain
  closedDoor([174.0, h1z1], [0, -1], 0.92, 2.15);
  elevator([175.8, h1z1], [0, -1]);
  elevator([177.8, h1z1], [0, -1]);
  closedDoor([179.3, h1z1], [0, -1], 0.92, 2.15, '1145');
  pairDoor([181.5, h1z1], [0, -1], 1.6, 'STAIR');
  elevator([188.2, h1z1], [0, -1]);
  closedDoor([190.5, h1z1], [0, -1], 0.92, 2.15);
  pairDoor([197.25, h1z1], [0, -1], 1.72, '1161');
  onWall('steel', [193.3, h1z1], [193.8, h1z1], [0, -1], FY + 0.72, FY + 0.92, 0.32);
  onWall('steel', [193.48, h1z1], [193.62, h1z1], [0, -1], FY + 0.2, FY + 0.72, 0.12);
  col(193.3, h1z1 - 0.32, 193.8, h1z1, 0, FY + 0.92, { noNav: true });
  // ends: closed cross-corridor pairs
  pairDoor([h1x0, zc1], [1, 0], 1.8);
  pairDoor([h1x1, zc1], [-1, 0], 1.8);
  exitSign(h1x0, 2.6, zc1, [1, 0]);
  exitSign(h1x1, 2.6, zc1, [-1, 0]);
  cell(h1x0 + 0.02, 1.55, zc1 + 1.3, 0.32, 0.11, [1, 0, 0], signCell('1H01'));
  K.light(179.0, 2.7, zc1, { intensity: 10, distance: 11, color: 0xfff3e2 });
  K.light(191.5, 2.7, zc1, { intensity: 10, distance: 11, color: 0xfff3e2 });
  K.interior({ x0: h1x0, z0: h1z0, x1: h1x1, z1: h1z1 }, -0.3, CY + 0.1);
  yield;

  // ================= corridor 1H03 and the north doors =================
  const [n0, n1] = BI.ND;
  W([182.85, h3z0], [182.85, 76.55], { y1: 3.3 });
  W([186.15, h3z0], [186.15, 65.95], { y1: 3.3 });
  // the north vestibule's inner doors (not built behind): three tinted leaves in a bronze frame across the corridor end
  W([182.7, 64.15], [186.3, 64.15], {
    y1: 3.3,
    windows: [{ u0: 0.45, u1: 3.15, y0: FY, y1: 2.6, glass: 'tint' }],
  });
  for (let i = 0; i <= 3; i++) {
    const x = 183.15 + i * 0.9;
    bx('bronze', x - 0.03, FY, 64.28, x + 0.03, 2.6, 64.34);
    if (i < 3) bx('steel', x + 0.12, 1.0, 64.33, x + 0.78, 1.05, 64.39); // push bars
  }
  bx('bronze', 183.15, 2.15, 64.28, 185.85, 2.21, 64.34);
  hq('acoustic', h3x0, h3z0, h3x1, h3z1, CY, false);
  for (const z of [66.2, 69.1, 72.0, 74.9]) troffer((h3x0 + h3x1) / 2, z, CY, 'z');
  dado([h3x0, h3z0], [h3x0, h1z0], [1, 0]);
  dado([h3x1, h3z0], [h3x1, h1z0], [-1, 0], [[n0, n1]]);
  dado([h3x0, h3z0], [183.15, h3z0], [0, 1]);
  dado([185.85, h3z0], [h3x1, h3z0], [0, 1]);
  closedDoor([h3x0, 64.9], [1, 0], 0.92, 2.15, '1144F');
  closedDoor([h3x0, 68.6], [1, 0], 0.92, 2.15, '1144A');
  closedDoor([h3x1, 64.9], [-1, 0], 0.92, 2.15, '1152');
  board([h3x0, 71.0], [h3x0, 73.4], [1, 0]);
  // 1154 north-west door: oak leaf propped open into the corridor, hinged on its south jamb
  bx('oak', 185.1, FY + 0.01, n1 - 0.05, h3x1 - 0.01, FY + 2.22, n1);
  bx('steel', 185.25, FY + 0.95, n1 - 0.11, 185.35, FY + 1.05, n1 - 0.05);
  col(185.1, n1 - 0.05, h3x1 - 0.01, n1, 0, FY + 2.22, { noNav: true });
  bx('steel', h3x1, 0, n0, 186.75, FY + 0.006, n1);
  cell(h3x1 - 0.02, 1.55, n1 + 0.35, 0.32, 0.11, [-1, 0, 0], signCell('1154'));
  exitSign(184.5, 2.7, 64.3, [0, 1]);
  cell(h3x0 + 0.02, 1.55, 75.6, 0.32, 0.11, [1, 0, 0], signCell('1H03'));
  K.light(184.5, 2.7, 70.5, { intensity: 10, distance: 11, color: 0xfff3e2 });
  K.interior({ x0: h3x0, z0: h3z0, x1: h3x1, z1: h3z1 }, -0.3, CY + 0.1);
  yield;

  // ================= BRWN 1154: walls, floor, ceiling =================
  const [rx0, rz0, rx1, rz1] = BI.R,
    RW = 186.75; // the thick west wall's room face (z < 69.35)
  W([186.3, 65.8], [196.15, 65.8], { y1: 4.2, mat: 'paint' });
  W([196.0, rz0], [196.0, rz1], { y1: 4.2, mat: 'paint' });
  W([186.375, rz0], [186.375, 69.35], {
    y1: 4.2,
    thick: 0.75,
    mat: 'paint',
    doors: [{ u0: n0 - rz0, u1: n1 - rz0, y1: 2.3 }],
  });
  W([186.1, 69.35], [186.1, rz1], { y1: 4.2, thick: 0.2, mat: 'paint' });
  // front floor (rows A..C, the bench) and the two landings inside the back doors
  hq('rubber', RW, rz0, rx1, 69.35, FY, true);
  hq('rubber', rx0, 69.35, rx1, TZ[0], FY, true);
  col(rx0, rz0, rx1, TZ[0], 0, FY);
  for (const [x0, x1] of [
    [rx0, 189.0],
    [192.95, rx1],
  ]) {
    hq('rubber', x0, ZH, x1, rz1, FY, true);
    col(x0, ZH, x1, rz1, 0, FY);
  }
  // floor under the two aisle stairs (row H's gaps), so no ground shows past the stringers
  for (const s of BI.ST)
    if (!dry) hq('rubber', s - 0.46, TZ[4] - 0.01, s + 0.46, ZH + 0.01, FY - 0.002, true);
  // closet 1154A between the landings (walls to the cloud), its door on the east landing
  bx('paint', 189.0, FY, 75.3, 192.95, CL, rz1);
  col(189.0, 75.3, 192.95, rz1, 0, CL);
  closedDoor([192.95, 75.92], [1, 0], 0.86, 2.1);
  cell(192.97, 2.4, 75.92, 0.32, 0.11, [1, 0, 0], signCell('1154A'));
  // ceiling: black open deck, the acoustic cloud over the seats (white fascia, LED slots), the projector
  hq('deck', rx0, rz0, rx1, rz1, RY, false);
  hq('acoustic', rx0, 69.5, rx1, rz1, CL, false);
  bx('paint', rx0, CL - 0.18, 69.44, rx1, CL, 69.5);
  for (const z of [70.6, 72.1, 73.6, 75.1])
    bx('lightS', 187.0, CL - 0.02, z - 0.04, 195.1, CL, z + 0.04);
  bx('paint', 190.3, CL - 0.32, 70.0, 190.7, CL - 0.02, 70.45);
  bx('dark', 190.4, CL - 0.22, 69.97, 190.6, CL - 0.12, 70.0);
  // two ring pendants over the bench, a track rail
  for (const x of [189.3, 191.7]) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      rb(
        'lightS',
        x + Math.cos(a) * 0.45,
        3.0,
        67.2 + Math.sin(a) * 0.45,
        0.25,
        0.05,
        0.05,
        -a + Math.PI / 2,
      );
    }
    bx('dark', x - 0.008, 3.02, 67.192, x + 0.008, RY, 67.208);
  }
  bx('dark', 187.2, 3.86, 68.48, 194.0, 3.9, 68.52);
  for (const x of [187.9, 189.6, 191.4, 193.1])
    bx('dark', x - 0.05, 3.72, 68.45, x + 0.05, 3.86, 68.6);
  // walls: tan acoustic panels 2.05 .. 3.35, a grey-green fabric band 1.2 .. 2.0 along the seating
  onWall('panel', [rx1, 66.2], [rx1, 76.3], [-1, 0], 2.05, 3.35, 0.04);
  onWall('fabricG', [rx1, 69.6], [rx1, 75.0], [-1, 0], 1.2, 2.0, 0.03);
  onWall('panel', [rx0, 69.6], [rx0, 76.3], [1, 0], 2.05, 3.35, 0.04);
  onWall('fabricG', [rx0, 69.8], [rx0, 74.2], [1, 0], 1.2, 2.0, 0.03);
  onWall('panel', [RW, 66.2], [RW, 69.2], [1, 0], 2.45, 3.35, 0.04);
  onWall('panel', [186.4, rz1], [188.0, rz1], [0, -1], 2.45, 3.35, 0.04);
  onWall('panel', [194.0, rz1], [195.6, rz1], [0, -1], 2.45, 3.35, 0.04);
  skirt([rx1, rz0], [rx1, rz1], [-1, 0]);
  skirt([RW, rz0], [RW, 69.35], [1, 0], [[n0, n1]]);
  skirt([rx0, ZH], [189.0, rz1], [0, -1], [BI.RD[0]]);
  skirt([192.95, rz1], [rx1, rz1], [0, -1], [BI.RD[1]]);
  exitSign(RW, 2.6, (n0 + n1) / 2, [1, 0]);
  for (const [a, b] of BI.RD) exitSign((a + b) / 2, 2.6, rz1, [0, -1]);
  K.light(XC, 3.4, 67.6, { intensity: 13, distance: 11, color: 0xfff4e6 });
  K.light(XC, 3.2, 71.5, { intensity: 12, distance: 10, color: 0xfff4e6 });
  K.light(XC, 3.2, 74.5, { intensity: 11, distance: 10, color: 0xfff4e6 });
  K.interior({ x0: RW, z0: rz0, x1: rx1, z1: 69.5 }, -0.3, RY + 0.1);
  K.interior({ x0: rx0, z0: 69.5, x1: rx1, z1: rz1 }, -0.3, CL + 0.1);
  yield;

  // ================= BRWN 1154: tiers D..H, the aisle stairs, rows A..H (seating chart) =================
  const PITCH = 0.56;
  // seat k of n counted from the east (the chart's left), lh: the left-handed (red) seats at the west ends
  const row = (c, n, y, z, nl = 0, ks = null) => {
    for (let k = 1; k <= n; k++) {
      const kk = ks ? ks[k - 1] : k;
      seats.push([c + ((n + 1) / 2 - k) * PITCH, y, z, kk > n - nl]);
    }
  };
  row(190.22, 4, FY, 68.3, 2); // A3..A6 (A5, A6 left-handed)
  row(XC, 10, FY, 69.2, 2); // B
  row(XC, 11, FY, 70.1, 0); // C
  const wu = cellUV(BROWN_ATLAS.wheel);
  for (const x of [192.37, 191.81, 188.73])
    qn(
      'atlas',
      [x - 0.25, FY + 0.003, 68.5],
      [x + 0.25, FY + 0.003, 68.5],
      [x + 0.25, FY + 0.003, 68.05],
      [x - 0.25, FY + 0.003, 68.05],
      [0, 1, 0],
      wu,
    );
  const H = [
    [rx0, BI.ST[0] - 0.45],
    [BI.ST[0] + 0.45, BI.ST[1] - 0.45],
    [BI.ST[1] + 0.45, rx1],
  ];
  for (let i = 0; i < 5; i++) {
    const z0 = TZ[i],
      top = TY[i],
      lo = i ? TY[i - 1] : FY,
      zb = i < 4 ? TZ[i + 1] : ZH;
    const pieces = i < 4 ? [[rx0, rx1]] : H;
    for (const [x0, x1] of pieces) {
      const z1 = i === 4 && x0 > BI.ST[0] && x1 < BI.ST[1] ? 75.3 : zb;
      hq('rubber', x0, z0, x1, z1, top, true);
      vq('rubber', [x0, z0], [x1, z0], lo, top, [0, -1]);
      bx('dark', x0, top - 0.012, z0 - 0.01, x1, top + 0.004, z0 + 0.05); // nosing
      K.collide(rect(x0, z0, x1, z1), 0, top, { noNav: i > 0 });
      if (i === 4) {
        // row H's knee wall over the landings, a rail on top (not over the closet)
        if (z1 === zb) {
          vq('rubber', [x0, zb], [x1, zb], FY, top, [0, 1]);
          K.railing([x0 + 0.05, zb - 0.04], [x1 - 0.05, zb - 0.04], { y0: top, h: 0.9 });
        }
        // the stair gaps' side faces (facing out of the piece, into the gap)
        if (x0 > rx0) vq('rubber', [x0, z0], [x0, z1], FY, top, [-1, 0]);
        if (x1 < rx1) vq('rubber', [x1, z0], [x1, z1], FY, top, [1, 0]);
        // the middle piece's back face (its 5 cm ends show past the closet's corners)
        if (z1 !== zb) vq('rubber', [x0, z1], [x1, z1], FY, top, [0, 1]);
      }
    }
    const sz = z0 + 0.45;
    if (i === 0) row(XC, 12, top, sz, 2); // D (D11, D12)
    if (i === 1) row(XC, 12, top, sz, 3); // E (E10..E12)
    if (i === 2) row(XC, 12, top, sz, 3); // F (F10..F12)
    if (i === 3) row(190.975, 3, top, sz, 0); // G1..G3
    if (i === 4) {
      // H1..H3 east, H4..H9 centre, H10..H12 west (H12 left-handed)
      for (const [x, lh] of [
        [195.435, false],
        [194.875, false],
        [194.315, false],
        [187.685, false],
        [187.125, false],
        [186.565, true],
      ])
        seats.push([x, top, sz, lh]);
      row(190.975, 6, top, sz, 0);
    }
    if (i % 2 === 1) yield;
  }
  // aisle stairs: from each landing up into row H (4 risers to its top), handrails on the side walls
  for (const x of BI.ST)
    K.stairs({
      x,
      z: ZH,
      dir: [0, -1],
      width: 0.9,
      y0: FY,
      rise: TY[4] - FY,
      tread: 0.26,
      rails: false,
      mat: 'rubber',
      riserMat: 'dark',
      stringerMat: 'paint',
    });
  if (!dry)
    for (const [x, d] of [
      [rx0 + 0.05, 1],
      [rx1 - 0.05, -1],
    ]) {
      K.beam(B('steel'), [x, FY + 0.9, 70.0], [x, TY[4] + 0.9, 75.1], 0.045);
      for (const z of [70.4, 72.2, 74.2]) {
        const y = FY + 0.9 + ((TY[4] - FY) * (z - 70.0)) / 5.1;
        bx('steel', x - d * 0.05, y - 0.02, z - 0.015, x, y, z + 0.015);
      }
    }
  yield;

  // ================= BRWN 1154: the front (chalkboard, screens, demonstration bench, lectern, AV rack) =================
  onWall('taupe', [RW, rz0], [rx1, rz0], [0, 1], FY + 0.1, 0.9, 0.012);
  onWall('dark', [RW, rz0], [rx1, rz0], [0, 1], FY, FY + 0.1, 0.016);
  onWall('steel', [187.41, rz0], [193.59, rz0], [0, 1], 0.88, 2.14, 0.02);
  cell(XC, 1.5, rz0 + 0.025, 6.1, 1.2, [0, 0, 1], BROWN_ATLAS.board);
  onWall('steel', [187.45, rz0], [193.55, rz0], [0, 1], 0.86, 0.9, 0.08); // chalk tray
  onWall('paint', [187.3, rz0], [193.7, rz0], [0, 1], 2.18, 2.34, 0.18); // light valance
  bx('lightS', 187.32, 2.17, rz0 + 0.02, 193.68, 2.18, rz0 + 0.17);
  // two screen housings under the deck, the east screen lowered with a slide
  for (const [x0, x1] of [
    [187.4, 190.3],
    [190.7, 193.6],
  ])
    bx('paint', x0, RY - 0.16, rz0 + 0.12, x1, RY, rz0 + 0.34);
  onWall('dark', [190.85, rz0], [193.45, rz0], [0, 1], 2.42, 4.0, 0.012, 0.22);
  cell(192.15, 3.2, rz0 + 0.236, 2.56, 1.42, [0, 0, 1], BROWN_ATLAS.slide, 'screenL');
  // demonstration bench: oak veneer sides, orange end panels and knee space, black epoxy top, sink and goosenecks
  bx('oak', 188.1, FY + 0.1, 66.88, 192.9, 0.88, 67.6);
  bx('dark', 188.15, FY, 66.95, 192.85, FY + 0.1, 67.5); // toe kick
  for (const x of [188.0, 192.9]) bx('orange', x, FY, 66.85, x + 0.1, 0.88, 67.6);
  bx('orange', 189.9, FY + 0.1, 67.6, 191.1, 0.78, 67.62);
  bx('dark', 189.95, FY + 0.12, 67.61, 191.05, 0.74, 67.63);
  bx('epoxy', 187.97, 0.88, 66.82, 193.03, 0.92, 67.63);
  bx('steel', 188.3, 0.88, 66.95, 188.8, 0.921, 67.35);
  bx('dark', 188.34, 0.9, 66.99, 188.76, 0.922, 67.31);
  for (const x of [188.38, 188.72]) {
    bx('steel', x - 0.012, 0.92, 66.9, x + 0.012, 1.25, 66.924);
    bx('steel', x - 0.012, 1.23, 66.9, x + 0.012, 1.25, 67.1);
  }
  col(187.97, 66.82, 193.03, 67.63, 0, 0.92, { noNav: true });
  // lectern (orange, black top, monitor) and the AV rack in the north-west corner
  bx('orange', 187.4, FY, 67.7, 187.95, 1.0, 68.3);
  bx('epoxy', 187.37, 1.0, 67.67, 187.98, 1.04, 68.33);
  rb('dark', 187.675, 1.22, 67.82, 0.5, 0.32, 0.03, 0);
  col(187.37, 67.67, 187.98, 68.33, 0, 1.04, { noNav: true });
  bx('dark', RW, FY, 67.4, 187.32, 1.95, 68.0);
  bx('steel', 187.31, 0.3, 67.45, 187.33, 1.9, 67.95);
  col(RW, 67.4, 187.32, 68.0, 0, 1.95, { noNav: true });
  return { seats };
}

/** one tablet-arm lecture seat (local: the sitter faces -z, origin on the floor under the seat), vertex colours */
function chairGeometry(mat, lh) {
  const Bf = new Buf(mat, true),
    s = lh ? -1 : 1,
    SEAT = [0.52, 0.42, 0.29], // tan fabric
    FR = [0.3, 0.2, 0.18], // mauve-brown shell, arms, standard
    TAB = [0.22, 0.16, 0.14];
  const box = (ax0, y0, z0, ax1, y1, z1, col) => {
    const x0 = s > 0 ? ax0 : -ax1,
      x1 = s > 0 ? ax1 : -ax0;
    const P = (x, y, z) => [x, y, z];
    Bf.q(P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), 1, 1, null, col);
    Bf.q(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), 1, 1, null, col);
    Bf.q(P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), P(x0, y0, z0), 1, 1, null, col);
    Bf.q(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), 1, 1, null, col);
    Bf.q(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), 1, 1, null, col);
  };
  box(-0.27, 0, -0.04, -0.23, 0.66, 0.16, FR); // end standard
  box(-0.23, 0.4, -0.24, 0.23, 0.47, 0.2, SEAT);
  box(-0.23, 0.47, 0.17, 0.23, 0.96, 0.24, SEAT);
  box(-0.24, 0.42, 0.24, 0.24, 0.98, 0.27, FR); // back shell
  box(-0.27, 0.6, -0.2, -0.23, 0.66, 0.16, FR); // arm
  box(0.23, 0.42, -0.2, 0.27, 0.66, 0.22, FR);
  box(0.27, 0.62, -0.24, 0.29, 0.68, 0.14, TAB);
  return Bf;
}
/** the hall's seats as two InstancedMeshes (right- and left-handed tablets); seats from brownPlan's mesh pass */
export function brownSeats(seats, mat) {
  const out = [];
  for (const lh of [false, true]) {
    const list = seats.filter((p) => !!p[3] === lh);
    if (!list.length) continue;
    const Bf = chairGeometry(mat, lh),
      g = Bf.mesh().geometry,
      im = new InstancedMesh(g, mat, list.length),
      M = new Matrix4();
    list.forEach(([x, y, z], i) => {
      im.setMatrixAt(i, M.makeTranslation(x, y, z));
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere?.();
    im.castShadow = false;
    im.receiveShadow = false;
    im.name = lh ? 'brown-1154-seats-lh' : 'brown-1154-seats';
    im.userData.tris = Bf.tris * list.length;
    out.push(im);
  }
  return out;
}
