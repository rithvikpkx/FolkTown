// Mathematical Sciences Building (MATH), ground-floor interior: the east glass entrance, corridor 1H03, the passage to the
// lobby 1H02 under the tower, and lecture hall MATH 175 in the north wing (NWING). Built in code on the interior kit
// (createInterior, world frame: origin [0, 0], yaw 0, baseY 0, so local = world). The plan is a generator: a dry pass in
// math.js makes the colliders, lights and nav eagerly; the meshes are built lazily (interior.build) in time slices.
// Layout and sources: reference/hifi-v2/interiors/math/layout-spec.md (the 175 seating chart from the Registrar; the plan
// read off the campus floor plans; the finishes inferred, no interior photographs were found).
import { InstancedMesh, Matrix4, ShapeUtils, Vector2 } from 'three';
import { Buf, std } from './common.js';
import { ctex, cv, hasDOM, offsetRing, T } from './g3-southwest-kit.js';

/** plan constants (world metres; floors at y 0.05) */
export const MI = {
  FY: 0.05, // finished floor
  XC: -143.8, // hall axis (seating chart centre aisle-less centre block)
  ZF: 81.25, // hall clear front (the board wall)
  Z0: 83.2, // first riser (row A)
  RD: 0.78, // row depth
  RH: 0.12, // row rise
  NR: 13, // rows A..M
  ZB: 96.35, // hall clear back (corridor wall)
  HY: 5.0, // hall ceiling
  HD: [-148.2, -139.9], // hall door centres in the corridor wall (1.8 wide)
  // corridor 1H03, passage, lobby 1H02 (clear rects x0, z0, x1, z1) and ceilings
  C: [-149.35, 96.65, -135.1, 100.15],
  CY: 3.0,
  P: [-145.65, 100.45, -141.55, 103.45],
  PY: 3.0,
  L: [-155.05, 103.75, -132.55, 109.48],
  LY: 3.3,
  ED: [97.6, 99.35], // east entrance door (z), in the connector's east face x -134.8
  ES: [
    [96.8, 97.6],
    [99.35, 100.15],
  ], // its sidelights
  PD: [
    [-145.55, -144.15],
    [-143.05, -141.65],
  ], // glass doors corridor -> passage (x), in the wall z 100.3
};
export const mathFill = () => MI.FY + MI.RH * MI.NR; // cross-aisle / row M top (1.61)
/** rooms for the collider cut in math.js: clear rect + ceiling */
export const MATH_ROOMS = [
  [...MI.C, MI.CY],
  [...MI.P, MI.PY],
  [...MI.L, MI.LY],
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

/** Sutherland-Hodgman: the part of ring P with s * (p[ax] - c) >= 0 */
export function clipHalf(P, ax, c, s) {
  const out = [],
    ins = (p) => s * (p[ax] - c) >= -1e-9;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length],
      ia = ins(a),
      ib = ins(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (c - a[ax]) / (b[ax] - a[ax]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
export const clipPoly = (P, ...hs) => hs.reduce((r, [ax, c, s]) => clipHalf(r, ax, c, s), P);

// the line through p, q meets z = zz
const atZ = (p, q, zz) => {
  const t = (zz - p[1]) / (q[1] - p[1]);
  return [p[0] + (q[0] - p[0]) * t, zz];
};
/**
 * The hall's rings from the wing's outline (NWING, 17 points, edge 9 = the z 96.5 back): IR the lining walls' centre line
 * (0.3 in), HP the clear floor (0.45 in), both with the back edge moved to the corridor wall (z 96.5 / 96.35).
 */
export function mathHallRings(NWING) {
  const fix = (R, zz) => {
    const o = R.slice();
    o[9] = atZ(R[8], R[9], zz);
    o[10] = atZ(R[11], R[10], zz);
    return o;
  };
  return { IR: fix(offsetRing(NWING, -0.3), 96.5), HP: fix(offsetRing(NWING, -0.45), MI.ZB) };
}
const xRange = (P, z) => {
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length];
    if ((a[1] - z) * (b[1] - z) > 0 || a[1] === b[1]) continue;
    const x = a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  return [lo, hi];
};

// ---------------------------------------------------------------------------------------------------------------------------
// canvases (each tiles once per period metres; the kit's uvs are metric)
const PER = { terr: 1.6, carpet: 1.0, acoustic: 0.6, block: 0.8 };
function terrSteps() {
  // warm grey terrazzo, chips of white / grey / ochre, a brass divider strip on the 1.6 m grid
  const N = 512,
    c = cv(N, N),
    g = c.getContext('2d'),
    r = rng(17);
  g.fillStyle = '#b9b1a3';
  g.fillRect(0, 0, N, N);
  const cols = [
    '236,232,224',
    '120,116,110',
    '196,170,120',
    '160,150,138',
    '90,86,82',
    '220,206,178',
  ];
  // batched: one path (one fill) per colour x opacity bucket; the small chips are rects and only the big ones (1 in 10) are
  // ellipses, so the canvas paints within the warm-item budget
  const bucket = (b) => {
    g.fillStyle = `rgba(${cols[b % cols.length]},${(0.45 + 0.2 * Math.floor(b / cols.length)).toFixed(2)})`;
    g.beginPath();
    for (let k = 0; k < 420; k++) {
      const x = r() * N,
        y = r() * N;
      if (r() < 0.1) {
        const s = 2.5 + r() * 4.5;
        g.moveTo(x + s, y);
        g.ellipse(x, y, s, s * (0.5 + r() * 0.5), r() * 3, 0, Math.PI * 2);
      } else {
        const s = 1 + r() * 3;
        g.rect(x, y, s, s * (0.5 + r() * 0.5));
      }
    }
    g.fill();
  };
  // four warm steps of 4-5 buckets each (one step of 18 painted in ~9 ms)
  const steps = [0, 5, 10, 14].map((b0, i, a) => () => {
    for (let b = b0; b < (a[i + 1] ?? cols.length * 3); b++) bucket(b);
  });
  steps.push(() => {
    g.fillStyle = 'rgba(150,118,62,0.9)';
    g.fillRect(0, 0, N, 3);
    g.fillRect(0, 0, 3, N);
  });
  return { c, steps };
}
function carpetCanvas() {
  // blue-grey loop pile with a darker fleck and a faint 0.5 m tile seam
  const N = 256,
    c = cv(N, N),
    g = c.getContext('2d'),
    r = rng(29);
  g.fillStyle = '#4a5566';
  g.fillRect(0, 0, N, N);
  for (const [st, n] of [
    ['rgba(30,36,48,0.35)', 3500],
    ['rgba(110,122,140,0.3)', 2450],
    ['rgba(140,120,96,0.25)', 1050],
  ]) {
    g.fillStyle = st;
    g.beginPath();
    for (let k = 0; k < n; k++) g.rect(r() * N, r() * N, 1 + r() * 2, 1);
    g.fill();
  }
  g.fillStyle = 'rgba(20,24,32,0.25)';
  for (const p of [0, N / 2]) {
    g.fillRect(p, 0, 1, N);
    g.fillRect(0, p, N, 1);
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
  // painted concrete block, 400 x 200 mm in running bond (0.8 m = 2 blocks x 4 courses), struck joints, cream paint
  const N = 256,
    c = cv(N, N),
    g = c.getContext('2d'),
    r = rng(53),
    bw = N / 2,
    bh = N / 4;
  g.fillStyle = '#e4dccb';
  g.fillRect(0, 0, N, N);
  for (const st of ['rgba(255,255,250,0.25)', 'rgba(120,108,90,0.14)']) {
    g.fillStyle = st;
    g.beginPath();
    for (let k = 0; k < 1300; k++) g.rect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(110,100,84,0.45)';
  for (let j = 0; j < 4; j++) {
    g.fillRect(0, j * bh, N, 2);
    const off = j % 2 ? bw / 2 : 0;
    for (let x = off; x < N + 1; x += bw) g.fillRect(x % N, j * bh, 2, bh);
  }
  return c;
}

// the sign / board atlas (1024 x 512)
const AW = 1024,
  AH = 512;
export const MATH_ATLAS = {
  boards: [
    [0, 0, 341, 170],
    [341, 0, 341, 170],
    [682, 0, 342, 170],
  ],
  slide: [0, 170, 400, 222],
  dir: [400, 170, 240, 222],
  exit: [640, 170, 128, 54],
  wheel: [768, 170, 64, 54],
  flyers: Array.from({ length: 6 }, (_, i) => [640 + i * 64, 226, 64, 96]),
};
export const MATH_SIGNS = ['MATH 175', '175A', '125', '122', '128', '130', 'STAIR', '1H03'];
const signCell = (t) => [Math.max(0, MATH_SIGNS.indexOf(t)) * 128, 400, 128, 56];
function atlasSteps() {
  const c = cv(AW, AH),
    g = c.getContext('2d'),
    r = rng(71);
  g.fillStyle = '#20262c';
  g.fillRect(0, 0, AW, AH);
  // chalkboards: slate green, chalk dust, a lecture's worth of calculus
  const notes = [
    ['lim  (sin x)/x = 1', 'x -> 0', "f'(x) = lim [f(x+h) - f(x)]/h", 'integral x² dx = x³/3 + C'],
    ['d/dx e^x = e^x', 'integral 0..1  2x dx = 1', 'y = mx + b', 'sum 1/n²  = pi²/6'],
    [
      'MA 16100   Exam 2 Thu',
      'chain rule:',
      "(f o g)' = f'(g) · g'",
      'x = (-b ± sqrt(b²-4ac)) / 2a',
    ],
  ];
  // then one warm step per board, the slide, the directory, EXIT, the flyers, the signs
  // the first fillText in a font loads it (~4 ms each): one step per font on a scratch canvas first
  const steps = ['italic 17px serif', '17px serif', 'bold 18px sans-serif'].map((f) => () => {
    const p = cv(8, 8).getContext('2d');
    p.font = f;
    p.fillText('Ag', 0, 6);
  });
  for (const [i, [x, y, w, h]] of MATH_ATLAS.boards.entries())
    steps.push(() => {
      g.fillStyle = '#2f4a3c';
      g.fillRect(x, y, w, h);
      for (const al of [0.04, 0.07, 0.1]) {
        g.fillStyle = `rgba(230,236,226,${al})`;
        g.beginPath();
        for (let k = 0; k < 167; k++) g.rect(x + r() * w, y + r() * h, 2 + r() * 14, 1 + r() * 4);
        g.fill();
      }
      g.fillStyle = 'rgba(238,240,232,0.85)';
      g.font = 'italic 17px serif';
      notes[i].forEach((t, j) => {
        g.fillText(t, x + 14 + (j % 2) * 10, y + 32 + j * 36);
      });
    });
  // projected slide
  steps.push(() => {
    const [x, y, w, h] = MATH_ATLAS.slide;
    g.fillStyle = '#f4f3ee';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#8e6f3e';
    g.fillRect(x, y, w, 30);
    g.fillStyle = '#ffffff';
    g.font = 'bold 18px sans-serif';
    g.fillText('MA 16100  ·  Lesson 12: The Chain Rule', x + 12, y + 21);
    g.fillStyle = '#222';
    g.font = '17px serif';
    [
      'If y = f(u) and u = g(x), then',
      '      dy/dx = (dy/du) · (du/dx)',
      'Example:  y = (3x² + 1)^5',
      "      y' = 5(3x² + 1)^4 · 6x",
    ].forEach((t, j) => {
      g.fillText(t, x + 18, y + 64 + j * 34);
    });
    g.strokeStyle = '#2b5f8a';
    g.lineWidth = 2;
    g.beginPath();
    for (let k = 0; k <= 40; k++) {
      const px = x + 280 + k * 2.6,
        py = y + 150 - Math.sin(k / 6) * 26;
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
  });
  // lobby directory (room numbers and departments only)
  steps.push(() => {
    const [x, y, w, h] = MATH_ATLAS.dir;
    g.fillStyle = '#1d2228';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#c9a85a';
    g.fillRect(x, y, w, 26);
    g.fillStyle = '#111';
    g.font = 'bold 14px sans-serif';
    g.fillText('MATHEMATICAL SCIENCES', x + 10, y + 18);
    g.fillStyle = '#e8e6e0';
    g.font = '12px sans-serif';
    [
      'FLOOR 1',
      '  175  Lecture Hall',
      '  1xx  Classrooms',
      '  Elevators · Stairs',
      'FLOOR 2',
      '  Mathematics Office',
      'FLOOR 3',
      '  Math Sciences Library',
      'FLOORS 4 - 8',
      '  Faculty Offices',
      'LOWER LEVEL  Statistics',
    ].forEach((t, j) => {
      g.fillText(t, x + 10, y + 46 + j * 15.5);
    });
  });
  // EXIT, wheelchair symbol
  steps.push(() => {
    const [x, y, w, h] = MATH_ATLAS.exit;
    g.fillStyle = '#16120f';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#ff3b2a';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.fillText('EXIT', x + w / 2, y + 40);
    g.textAlign = 'left';
    const [wx, wy, ww, wh] = MATH_ATLAS.wheel;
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
  // flyers for the corridor board
  steps.push(() => {
    MATH_ATLAS.flyers.forEach(([x, y, w, h], i) => {
      const hue = [44, 205, 0, 120, 280, 30][i];
      g.fillStyle = `hsl(${hue},45%,86%)`;
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle = `hsl(${hue},55%,35%)`;
      g.fillRect(x + 6, y + 8, w - 12, 12);
      g.fillStyle = 'rgba(40,40,40,0.6)';
      for (let k = 0; k < 7; k++) g.fillRect(x + 7, y + 30 + k * 8, w - 14 - (k % 3) * 8, 3);
    });
  });
  // room signs: dark bronze plate, cream letters
  steps.push(() => {
    for (const t of MATH_SIGNS) {
      const [x, y, w, h] = signCell(t);
      g.fillStyle = '#3a3128';
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle = '#efe6d2';
      g.font = `bold ${t.length > 5 ? 24 : 30}px sans-serif`;
      g.textAlign = 'center';
      g.fillText(t, x + w / 2, y + h / 2 + 10);
      g.textAlign = 'left';
    }
  });
  return { c, steps };
}

// staged painters ({ c, steps }): interior.warm paints one step per item (mathWarm), the material's first read finishes the rest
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
const STAGED = [
  ['terr', terrSteps, 5],
  ['atlas', atlasSteps, 11],
];
/** interior.warm items ahead of the materials: one painter step each (≤ ~3 ms), in order */
export function mathWarm() {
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
export function mathInteriorMats() {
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
    terr: () => canvas('terr', finish('terr', terrSteps), 0xb9b1a3, 0.3, { envMapIntensity: 0.45 }),
    carpet: () => canvas('carpet', carpetCanvas, 0x4a5566, 0.97, { envMapIntensity: 0.03 }),
    acoustic: () =>
      canvas('acoustic', acousticCanvas, 0xe9e6df, 0.95, {
        emissive: 0xfff4e6,
        emissiveIntensity: 0.12,
        envMapIntensity: 0.04,
      }),
    block: () => canvas('block', blockCanvas, 0xe4dccb, 0.9, paint),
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
    dark: () => m(0x23262a, 0.6),
    steel: () => m(0xb4b8bc, 0.35, { metalness: 0.7 }),
    bronze: () => m(0x4a3a2a, 0.4, { metalness: 0.6 }),
    laminate: () => m(0xd8d0c0, 0.45),
    fabric: () => m(0x56606e, 0.95), // acoustic wall panels
    stage: () => m(0x2a2c30, 0.8), // platform skirt, booth
    lightS: () => emi(0xfff6e8, 1.5),
    none: () => {
      const s = m(0, 1);
      s.visible = false; // openings whose glass / frame / reveals the shell draws: the build drops these meshes
      return s;
    },
    chairV: () => m(0xffffff, 0.7, { vertexColors: true }),
  });
}

// ---------------------------------------------------------------------------------------------------------------------------
/**
 * The interior on kit K (createInterior, origin [0, 0], yaw 0, baseY 0: local = world). dry: colliders, lights, nav and
 * camera boxes only (the eager pass in math.js); otherwise geometry only (the lazy build), returning
 * { seats: [[x, y, z, leftHanded]] } for mathSeats. NWING: the wing's outline from math.js. A generator: it yields
 * between parts and every few rows so the lazy build stays inside its slice budget.
 */
export function* mathPlan(K, dry, NWING) {
  const { FY, XC, ZF, Z0, RD, RH, NR, ZB, HY, HD } = MI;
  const FILL = mathFill();
  const { IR, HP } = mathHallRings(NWING);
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
  // horizontal rect / convex polygon (metric uvs), vertical quad a..b ([x, z]) facing n ([x, z])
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
  const fan = (k, P, y, up) => {
    if (dry || P.length < 3) return;
    const Bf = B(k),
      n = [0, up ? 1 : -1, 0];
    for (let i = 1; i + 1 < P.length; i++) {
      const a = [P[0][0], y, P[0][1]],
        b = [P[i][0], y, P[i][1]],
        c = [P[i + 1][0], y, P[i + 1][1]];
      if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, P[0], P[i], P[i + 1]);
      else Bf.tri(a, c, b, P[0], P[i + 1], P[i]);
    }
  };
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
  // dark base along an axis wall face, cut at openings ([c0, c1] along the wall's axis)
  const skirt = (a, b, n, cs = []) => {
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1,
      lo = Math.min(a[ax], b[ax]),
      hi = Math.max(a[ax], b[ax]),
      at = (s) => (ax === 0 ? [s, a[1]] : [a[0], s]);
    let s = lo;
    for (const [c0, c1] of [...cs].sort((p, q) => p[0] - q[0])) {
      if (c0 > s + 0.02) onWall('dark', at(s), at(Math.min(c0, hi)), n, FY, FY + 0.1, 0.012);
      s = Math.max(s, c1);
    }
    if (hi > s + 0.02) onWall('dark', at(s), at(hi), n, FY, FY + 0.1, 0.012);
  };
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
  const downlight = (x, z, y) => {
    bx('lightS', x - 0.09, y - 0.014, z - 0.09, x + 0.09, y, z + 0.09);
    bx('steel', x - 0.12, y - 0.008, z - 0.12, x + 0.12, y - 0.002, z + 0.12);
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
        0.14,
        [n[0], 0, n[1]],
        signCell(t),
      );
    }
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
      MATH_ATLAS.exit,
      'screenL',
    );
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

  // ================= corridor 1H03 and the east entrance =================
  const [cx0, cz0, cx1, cz1] = MI.C,
    zc = (cz0 + cz1) / 2;
  for (const [x0, z0, x1, z1] of [MI.C, MI.P, MI.L]) {
    hq('terr', x0 - 0.16, z0 - 0.16, x1 + 0.16, z1 + 0.16, FY, true);
    col(x0, z0, x1, z1, 0, FY);
  }
  const XA = IR[10][0],
    XB = IR[9][0];
  // the hall's back wall is the corridor's north wall: two door pairs into the hall (y 0..2.4)
  W([XA, 96.5], [XB, 96.5], {
    y1: HY,
    doors: HD.map((c) => ({ u0: c - 0.9 - XA, u1: c + 0.9 - XA, y1: 2.4 })),
  });
  W([XB, 96.575], [cx1, 96.575], { y1: 3.3, thick: 0.15 });
  W([-149.5, cz0], [-149.5, cz1], { y1: 3.3 });
  const PD = MI.PD;
  W([-149.65, 100.3], [cx1, 100.3], {
    y1: 3.3,
    doors: PD.map(([a, b]) => ({ u0: a + 149.65, u1: b + 149.65, y1: 2.3, glass: true })),
  });
  // east entrance: the shell draws the storefront (bronze reveals, sidelight glass); this lining only closes the room
  const [d0, d1] = MI.ED;
  W([-134.95, cz1], [-134.95, cz0], {
    y1: 3.3,
    revealMat: 'none',
    frameMat: 'none',
    doors: [{ u0: cz1 - d1, u1: cz1 - d0, y1: 3.2 }],
    windows: MI.ES.map(([s0, s1]) => ({
      u0: cz1 - s1,
      u1: cz1 - s0,
      y0: 0,
      y1: 3.2,
      glass: 'none',
    })),
  });
  K.doubleGlassDoors([-135.1, d1], [-135.1, d0], {
    y0: FY,
    y1: 2.3,
    thick: 0.1,
    frameMat: 'bronze',
  });
  bx('bronze', -135.12, 2.28, d0, -134.84, 2.37, d1); // transom bar
  qn(
    'glass',
    [-134.97, 2.37, d0],
    [-134.97, 2.37, d1],
    [-134.97, 3.2, d1],
    [-134.97, 3.2, d0],
    [-1, 0, 0],
  );
  bx('steel', -135.1, 0, d0, -134.8, FY + 0.006, d1); // threshold
  for (const c of HD) bx('steel', c - 0.9, 0, 96.35, c + 0.9, FY + 0.006, 96.65);
  for (const [a, b] of PD) bx('steel', a, 0, 100.15, b, FY + 0.006, 100.45);
  // hall doors: oak leaves propped open into the corridor
  for (const c of HD)
    for (const s of [-1, 1]) {
      const hx = c + s * 0.87;
      bx('oak', hx - 0.025, FY + 0.01, 96.66, hx + 0.025, FY + 2.3, 97.52);
      bx('dark', hx - 0.03, FY + 1.3, 97.2, hx + 0.03, FY + 1.95, 97.32); // vision lite
      bx('steel', hx - 0.035, FY + 0.95, 97.38, hx + 0.035, FY + 1.05, 97.46); // pull
      col(hx - 0.03, 96.66, hx + 0.03, 97.52, 0, FY + 2.3, { noNav: true });
    }
  hq('acoustic', cx0, cz0, cx1, cz1, MI.CY, false);
  for (let x = cx0 + 1.6; x < cx1 - 0.6; x += 2.4) troffer(x, zc, MI.CY, 'x');
  skirt(
    [XA, 96.65],
    [cx1, 96.65],
    [0, 1],
    HD.map((c) => [c - 0.9, c + 0.9]),
  );
  skirt([cx0, 100.15], [cx1, 100.15], [0, -1], PD);
  skirt([cx0, cz0], [cx0, cz1], [1, 0]);
  for (const c of HD) {
    cell(c + 1.25, 1.55, 96.67, 0.32, 0.14, [0, 0, 1], signCell('MATH 175'));
    exitSign(c, 2.65, 96.65, [0, 1]);
  }
  // west end: the double exit door to the connector's west doors
  closedDoor([cx0, zc - 0.47], [1, 0], 0.92, 2.15);
  closedDoor([cx0, zc + 0.47], [1, 0], 0.92, 2.15);
  exitSign(cx0, 2.55, zc, [1, 0]);
  cell(cx0 + 0.02, 1.55, zc + 1.35, 0.32, 0.14, [1, 0, 0], signCell('1H03'));
  // notice board with flyers, a drinking fountain
  onWall('oak', [-148.9, 100.15], [-146.3, 100.15], [0, -1], 1.0, 2.05, 0.03);
  onWall('dark', [-148.85, 100.15], [-146.35, 100.15], [0, -1], 1.04, 2.01, 0.035);
  MATH_ATLAS.flyers.forEach((f, i) => {
    cell(-148.55 + i * 0.42, 1.52 + (i % 2 ? 0.08 : -0.06), 100.11, 0.3, 0.42, [0, 0, -1], f);
  });
  onWall('steel', [-139.3, 100.15], [-138.8, 100.15], [0, -1], FY + 0.72, FY + 0.92, 0.32);
  onWall('steel', [-139.12, 100.15], [-138.98, 100.15], [0, -1], FY + 0.2, FY + 0.72, 0.12);
  col(-139.3, 99.83, -138.8, 100.15, 0, FY + 0.92, { noNav: true });
  K.light(-146.0, 2.7, zc, { intensity: 11, distance: 11, color: 0xfff3e2 });
  K.light(-140.2, 2.7, zc, { intensity: 11, distance: 11, color: 0xfff3e2 });
  K.interior({ x0: cx0, z0: cz0, x1: cx1, z1: cz1 }, -0.3, MI.CY + 0.1);
  yield;

  // ================= passage and lobby 1H02 =================
  const [px0, pz0, px1, pz1] = MI.P;
  W([-145.8, 100.45], [-145.8, 103.45], { y1: 3.3 });
  W([-141.4, 100.45], [-141.4, 103.45], { y1: 3.3 });
  hq('acoustic', px0, pz0, px1, pz1, MI.PY, false);
  troffer((px0 + px1) / 2, (pz0 + pz1) / 2, MI.PY, 'x');
  closedDoor([px0, 102.4], [1, 0], 0.92, 2.15, '125');
  closedDoor([px1, 102.4], [-1, 0], 0.92, 2.15, 'STAIR');
  skirt([px0, pz0], [px0, pz1], [1, 0]);
  skirt([px1, pz0], [px1, pz1], [-1, 0]);
  K.interior({ x0: px0, z0: pz0 - 0.3, x1: px1, z1: pz1 + 0.3 }, -0.3, MI.PY + 0.1);

  const [lx0, lz0, lx1, lz1] = MI.L;
  W([lx0, 103.6], [px0, 103.6], { y1: 3.6 });
  W([px1, 103.6], [lx1, 103.6], { y1: 3.6 });
  bx('block', px0, MI.PY, 103.45, px1, 3.6, 103.75); // header over the passage mouth (lobby ceiling is higher)
  col(px0, 103.45, px1, 103.75, MI.PY, 3.6, { noNav: true });
  const lin = { revealMat: 'none', frameMat: 'none', y1: 3.6 };
  // the drawn faces stop 4 cm inside the shell's undercroft face (z 109.6), which was coplanar and z-fought from the
  // plaza; the dry pass keeps the shell line, so the colliders are unchanged
  const ZS = dry ? 109.6 : 109.56;
  W([-155.125, 103.45], [-155.125, ZS], { ...lin, thick: 0.15 });
  W([-132.475, 103.45], [-132.475, ZS], {
    ...lin,
    thick: 0.15,
    windows: [{ u0: 104.6 - 103.45, u1: 105.4 - 103.45, y0: 0.5, y1: 3.0, glass: 'none' }],
  });
  const SF = [
    [-149.5, -146.0],
    [-145.6, -142.0],
    [-141.6, -138.1],
  ];
  W([-155.2, dry ? 109.54 : 109.52], [-132.4, dry ? 109.54 : 109.52], {
    ...lin,
    thick: dry ? 0.12 : 0.08,
    windows: SF.map(([a, b]) => ({ u0: a + 155.2, u1: b + 155.2, y0: 0, y1: 3.1, glass: 'none' })),
  });
  hq('acoustic', lx0, lz0, lx1, lz1, MI.LY, false);
  for (let x = lx0 + 1.9; x < lx1 - 1; x += 3.0)
    for (const z of [105.3, 108.0]) troffer(x, z, MI.LY, 'z');
  for (const [x, t] of [
    [-147.5, 'STAIR'],
    [-153.0, '122'],
    [-139.0, 'STAIR'],
    [-136.6, '128'],
    [-134.2, '130'],
  ])
    closedDoor([x, lz0], [0, 1], 0.92, 2.15, t);
  skirt([lx0, lz0], [lx1, lz0], [0, 1], [[px0, px1]]);
  skirt([lx0, lz0], [lx0, lz1], [1, 0]);
  skirt([lx1, lz0], [lx1, lz1], [-1, 0]);
  // directory and two benches
  onWall('bronze', [-151.2, lz0], [-149.8, lz0], [0, 1], 1.05, 2.4, 0.04);
  cell(-150.5, 1.725, lz0 + 0.045, 1.3, 1.25, [0, 0, 1], MATH_ATLAS.dir);
  for (const [x0, x1] of [
    [-154.4, -152.4],
    [-137.4, -135.4],
  ]) {
    bx('oak', x0, FY + 0.4, lz1 - 0.95, x1, FY + 0.45, lz1 - 0.5);
    for (const x of [x0 + 0.15, x1 - 0.2])
      bx('steel', x, FY, lz1 - 0.9, x + 0.05, FY + 0.4, lz1 - 0.55);
    col(x0, lz1 - 0.95, x1, lz1 - 0.5, 0, FY + 0.45);
  }
  K.light(-149.0, 3.0, 106.6, { intensity: 12, distance: 13, color: 0xfff3e2 });
  K.light(-138.6, 3.0, 106.6, { intensity: 12, distance: 13, color: 0xfff3e2 });
  K.interior({ x0: lx0, z0: lz0, x1: lx1, z1: lz1 }, -0.3, MI.LY + 0.1);
  yield;

  // ================= MATH 175: lining, floor, ceiling =================
  for (let i = 0; i < IR.length; i++) {
    if (i === 9) continue;
    W(IR[i], IR[(i + 1) % IR.length], { y1: HY });
  }
  fan('carpet', HP, FY, true);
  K.collide(HP, 0, FY);
  if (!dry) {
    const Bf = B('acoustic');
    for (const [i, j, k] of ShapeUtils.triangulateShape(
      HP.map(([x, z]) => new Vector2(x, z)),
      [],
    )) {
      const a = [HP[i][0], HY, HP[i][1]],
        b = [HP[j][0], HY, HP[j][1]],
        c = [HP[k][0], HY, HP[k][1]];
      if (dot(crs(sub(b, a), sub(c, a)), [0, -1, 0]) >= 0) Bf.tri(a, b, c, HP[i], HP[j], HP[k]);
      else Bf.tri(a, c, b, HP[i], HP[k], HP[j]);
    }
  }
  for (let z = 82.4; z < 96.0; z += 1.6) {
    const [lo, hi] = xRange(HP, z);
    for (let x = XC - 6.0; x <= XC + 6.01; x += 1.5)
      if (x > lo + 0.6 && x < hi - 0.6) downlight(x, z, HY);
  }
  bx('lightS', -146.6, HY - 0.06, 82.6, -140.6, HY - 0.02, 82.75); // board wash
  bx('steel', -146.65, HY - 0.05, 82.5, -140.55, HY, 82.85);
  // fabric panels on the splayed side walls
  const inward = (a, b) => {
    const t = [b[0] - a[0], b[1] - a[1]],
      L = Math.hypot(t[0], t[1]),
      m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let n = [-t[1] / L, t[0] / L];
    if (n[0] * (XC - m[0]) + n[1] * (89 - m[1]) < 0) n = [-n[0], -n[1]];
    return { t: [t[0] / L, t[1] / L], L, m, n, ry: Math.atan2(-t[1] / L, t[0] / L) };
  };
  for (const i of [2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 15]) {
    const { L, m, n, ry } = inward(IR[i], IR[i + 1]);
    rb('fabric', m[0] + n[0] * 0.175, 3.3, m[1] + n[1] * 0.175, L - 0.16, 2.2, 0.05, ry);
  }
  K.light(XC, 4.5, 85.0, { intensity: 15, distance: 13, color: 0xfff4e6 });
  K.light(XC, 4.5, 89.5, { intensity: 15, distance: 13, color: 0xfff4e6 });
  K.light(XC, 4.5, 94.0, { intensity: 13, distance: 12, color: 0xfff4e6 });
  for (const [z0, z1, x0, x1] of [
    [ZF, 86.0, -148.3, -138.4],
    [86.0, 91.0, -150.0, -136.5],
    [91.0, ZB, -151.4, -135.6],
  ])
    K.interior({ x0, z0, x1, z1 }, -0.3, HY + 0.1);
  yield;

  // ================= MATH 175: rows A..M (seating chart: 2 aisles, side blocks of 2..5, centre 5..9) =================
  const aisle = (i) => 1.95 + (2.05 * Math.min(i, 12)) / 12;
  const SIDE = [2, 2, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5],
    CEN = [5, 5, 6, 6, 6, 7, 7, 8, 8, 8, 8, 9];
  const seat = (x, y, z, lh, lo, hi) => {
    if (x > lo + 0.28 && x < hi - 0.28) seats.push([x, y, z, lh]);
  };
  for (let i = 0; i < NR; i++) {
    const z0 = Z0 + RD * i,
      top = FY + RH * (i + 1),
      sz = z0 + 0.45;
    const poly = clipPoly(HP, [1, z0, 1], [1, z0 + RD, -1]);
    fan('carpet', poly, top, true);
    const [xl, xr] = xRange(HP, z0);
    vq('carpet', [xl, z0], [xr, z0], top - RH, top, [0, -1]);
    K.collide(poly, 0, top, { noNav: i > 0 });
    const aW = XC - aisle(i),
      aE = XC + aisle(i),
      [lo, hi] = xRange(HP, sz);
    for (const a of [aW, aE])
      bx('steel', a - 0.5, top - 0.012, z0 - 0.01, a + 0.5, top + 0.004, z0 + 0.05);
    if (i < 12) {
      const nc = CEN[i],
        ns = SIDE[i];
      for (let k = 0; k < nc; k++) seat(XC + (k - (nc - 1) / 2) * 0.53, top, sz, k === 0, lo, hi);
      for (let k = 0; k < ns; k++) {
        seat(aE + 0.765 + 0.53 * k, top, sz, k === 0, lo, hi);
        seat(aW - 0.765 - 0.53 * k, top, sz, false, lo, hi);
      }
    } else {
      // row M on the cross-aisle level: end seats, wheelchair places, the AV desk and a writing counter
      for (const [x, lh] of [
        [hi - 0.45, false],
        [-141.6, false],
        [-142.13, false],
        [-145.36, false],
        [-145.89, false],
        [-146.42, false],
        [-146.95, true],
        [lo + 0.45, false],
      ])
        seat(x, top, sz, lh, lo - 1, hi + 1);
      const wu = cellUV(MATH_ATLAS.wheel);
      for (const x of [hi - 1.35, lo + 1.35])
        qn(
          'atlas',
          [x - 0.3, top + 0.004, sz + 0.25],
          [x + 0.3, top + 0.004, sz + 0.25],
          [x + 0.3, top + 0.004, sz - 0.25],
          [x - 0.3, top + 0.004, sz - 0.25],
          [0, 1, 0],
          wu,
        );
      bx('laminate', -144.6, top + 0.72, z0 + 0.06, -143.0, top + 0.76, z0 + 0.74);
      bx('dark', -144.55, top, z0 + 0.08, -143.05, top + 0.72, z0 + 0.12);
      col(-144.6, z0 + 0.06, -143.0, z0 + 0.74, top, top + 0.76, { noNav: true });
      const c0 = aE + 0.55,
        c1 = hi - 1.85;
      bx('laminate', c0, top + 0.72, z0 + 0.05, c1, top + 0.76, z0 + 0.4);
      for (const x of [c0 + 0.05, c1 - 0.09])
        bx('steel', x, top, z0 + 0.3, x + 0.04, top + 0.72, z0 + 0.34);
      col(c0, z0 + 0.05, c1, z0 + 0.4, top, top + 0.76, { noNav: true });
    }
    if (i % 3 === 2) yield;
  }

  // ================= cross aisle at row M's level, the stairs up from the two doors, booth 175A =================
  const ZM = Z0 + RD * NR,
    F = clipPoly(HP, [1, ZM, 1]);
  for (const p of [
    clipPoly(F, [0, HD[0] - 0.9, -1]),
    clipPoly(F, [0, HD[0] + 0.9, 1], [0, HD[1] - 0.9, -1]),
    clipPoly(F, [0, HD[1] + 0.9, 1]),
  ]) {
    fan('carpet', p, FILL, true);
    K.collide(p, 0, FILL, { noNav: true });
  }
  for (const c of HD) {
    vq('block', [c - 0.9, ZM], [c - 0.9, ZB], FY, FILL, [1, 0]);
    vq('block', [c + 0.9, ZM], [c + 0.9, ZB], FY, FILL, [-1, 0]);
    K.stairs({
      x: c,
      z: ZB - 1.01,
      dir: [0, -1],
      width: 1.8,
      y0: FY,
      rise: FILL - FY,
      tread: 0.25,
      rails: false,
      mat: 'carpet',
      riserMat: 'dark',
      stringerMat: 'block',
    });
    for (const s of [-1, 1])
      K.railing([c + s * 0.9, ZM + 0.3], [c + s * 0.9, ZB - 0.05], { y0: FILL, h: 0.95 });
  }
  bx('block', -146.3, FILL, 95.45, -140.95, HY, ZB);
  col(-146.3, 95.45, -140.95, ZB, FILL, HY);
  closedDoor([-145.6, 95.45], [0, -1], 0.9, 2.1, '175A', FILL);
  onWall('dark', [-143.9, 95.45], [-142.9, 95.45], [0, -1], 3.2, 3.7, 0.02); // projection port
  yield;

  // ================= the front: platform, boards, screen, lectern, demo bench, exits =================
  bx('stage', -146.6, FY, ZF, -140.4, 0.235, 82.45);
  bx('oak', -146.6, 0.235, ZF, -140.4, 0.25, 82.45);
  col(-146.6, ZF, -140.4, 82.45, 0, 0.25);
  bx('oak', -141.85, 0.25, 81.9, -141.15, 1.3, 82.35);
  bx('dark', -141.9, 1.3, 81.85, -141.1, 1.34, 82.4);
  col(-141.9, 81.85, -141.1, 82.4, 0.25, 1.34, { noNav: true });
  bx('laminate', -146.2, 0.25, 81.9, -143.4, 1.12, 82.4);
  bx('dark', -146.25, 1.12, 81.85, -143.35, 1.16, 82.45);
  col(-146.25, 81.85, -143.35, 82.45, 0.25, 1.16, { noNav: true });
  MATH_ATLAS.boards.forEach((b, i) => {
    const x0 = [-147.0, -144.6, -142.2][i],
      x1 = x0 + 2.2;
    onWall('steel', [x0 - 0.04, ZF], [x1 + 0.04, ZF], [0, 1], 0.91, 2.29, 0.025);
    cell((x0 + x1) / 2, 1.6, ZF + 0.03, 2.2, 1.3, [0, 0, 1], b);
    onWall('steel', [x0, ZF], [x1, ZF], [0, 1], 0.9, 0.94, 0.08); // chalk tray
  });
  onWall('dark', [-145.55, ZF], [-141.45, ZF], [0, 1], 2.42, 4.78, 0.04);
  cell(-143.5, 3.6, ZF + 0.045, 3.9, 2.2, [0, 0, 1], MATH_ATLAS.slide, 'screenL');
  for (const i of [1, 16]) {
    const { m, n, ry } = inward(IR[i], IR[(i + 1) % IR.length]),
      at = (o) => [m[0] + n[0] * o, m[1] + n[1] * o];
    let p = at(0.165);
    rb('steel', p[0], FY + 1.12, p[1], 1.12, 2.24, 0.03, ry);
    p = at(0.18);
    rb('oak', p[0], FY + 1.075, p[1], 1.0, 2.15, 0.045, ry);
    p = at(0.21);
    rb('steel', p[0], FY + 1.0, p[1], 0.8, 0.05, 0.04, ry);
    p = at(0.17);
    rb('dark', p[0], 2.6, p[1], 0.66, 0.3, 0.04, ry);
    p = at(0.195);
    cell(p[0], 2.6, p[1], 0.6, 0.25, [n[0], 0, n[1]], MATH_ATLAS.exit, 'screenL');
  }
  return { seats };
}

/** one tablet-arm lecture seat (local: the sitter faces -z, origin on the floor under the seat), vertex colours */
function chairGeometry(mat, lh) {
  const Bf = new Buf(mat, true),
    s = lh ? -1 : 1,
    SEAT = [0.2, 0.25, 0.4],
    FR = [0.07, 0.07, 0.08],
    TAB = [0.55, 0.42, 0.28];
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
  box(-0.18, 0, -0.06, 0.18, 0.03, 0.14, FR);
  box(-0.04, 0.03, 0.0, 0.04, 0.4, 0.08, FR);
  box(-0.235, 0.4, -0.24, 0.235, 0.47, 0.2, SEAT);
  box(-0.235, 0.47, 0.18, 0.235, 0.98, 0.25, SEAT);
  box(-0.24, 0.45, 0.25, 0.24, 1.0, 0.27, FR);
  box(0.235, 0.42, -0.2, 0.26, 0.66, 0.22, FR);
  box(0.26, 0.3, -0.22, 0.28, 0.66, 0.14, TAB);
  return Bf;
}
/** the hall's seats as two InstancedMeshes (right- and left-handed tablets); seats from mathPlan's mesh pass */
export function mathSeats(seats, mat) {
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
    im.name = lh ? 'math-175-seats-lh' : 'math-175-seats';
    im.userData.tris = Bf.tris * list.length;
    out.push(im);
  }
  return out;
}
