// Elliott Hall of Music (ELLT): hero interior, rebuilt from the campus floor plans (academic-core alt team, 7 Dec 2026).
// Local frame of hotspots/elliott.js: x 0..58.6 NW -> SE, z 0..56.4 NE -> SW (the stage end, under the fly tower), the NE
// annex on z < 0; the interior kit's toW (origin O, yaw TH) is elliott.js W(). A dry pass in elliott.js makes the colliders,
// lights and nav eagerly; the meshes are built lazily (interior.build) in time slices.
//   Entrance: an open porch cut into the annex front under the Hovde bridge connector -> glass vestibule (GH03) -> the
//     ground lobby GH01 (rose marble walls, cream terrazzo with mauve bands and dark insets, white acoustic tile with two
//     continuous light lines: photo-based) -> two imperial stair halls in the annex (side flights to a half landing, one
//     wide central flight on to the first floor) -> the first-floor lobby 1H01 (marble / cream ashlar) and the bridge bay.
//   House: six passages through the back wall to a rear cross aisle (floor 3.4) over a fan of curved rows raked down to
//     the front (1.0); aisles, a mix position, a balcony set piece overhead (fascia, tan soffit with light coves, rising
//     rows: not walkable), dark teal side walls with cream vertical fins over a dark panelled base with exit doors, a dark
//     ceiling with transverse beams and blue lenses, a curved forestage with stairs, a wide black proscenium and a black
//     stage house with a band set-up and stage-light beams.
// Layout, sources and what is photo / plan / inferred: reference/hifi-v2/interiors/elliott/layout-spec.md.
import { AdditiveBlending, DoubleSide, MeshBasicMaterial } from 'three';
import { std } from './common.js';
import { ctex, cv, hasDOM, T } from './g3-southwest-kit.js';

const D2R = Math.PI / 180;
/** elevations and plan constants (local metres, module base 0) */
export const EI = {
  GY: 0.05, // ground floors (porch, vestibule, GH01, stair-hall foot)
  GC: 3.0, // ground ceilings
  F1: 3.4, // first floor (1H01, bridge bay, upper landings, passages, rear cross aisle)
  C1: 6.3, // first-floor ceilings
  LY: 1.715, // stair half landings
  SC: 7.0, // stair-hall ceilings
  HF: 1.0, // house front floor
  SY: 2.1, // stage deck
  BS: 6.6, // balcony soffit
  HC: 15.8, // house ceiling
  XC: 29.3, // house axis (the side walls mirror x' = 58.6 - x)
  AX: 29.2, // annex axis (vestibule, porch)
  C: [29.3, 72], // centre of the row arcs
  ZB: 10.6, // house back wall
  ZP: 54.2, // proscenium line
  ZS: 62.0, // stage back wall
  HALLS: [
    [15.2, 25.4],
    [33.0, 43.2],
  ], // stair halls (x), z -7.0 .. 0.5
  VX: [26.0, 32.4], // vestibule / porch / bridge bay (x)
  ZO: -5.2, // vestibule outer doors
  ZI: 0.25, // vestibule inner doors (in the hall's NE wall)
  PASS: [8.7, 16.7, 24.7, 33.1, 41.1, 49.1], // house passages (centre x, 2.0 wide)
  BOOTH: [25.9, 31.7, 11.7],
  MIX: [24.0, 13.6, 34.6, 17.6],
};
const { GY, GC, F1, C1, LY, SC, HF, SY, BS, HC, XC, AX, ZB, ZP, ZS } = EI;

/** NW side wall of the house (x rises towards the stage); the SE wall mirrors it */
const SIDE = [
  [3.1, 10.6],
  [3.1, 21.7],
  [3.5, 27.3],
  [4.3, 32.8],
  [5.4, 37.3],
  [6.8, 41.7],
  [9.4, 47.5],
  [12.6, 52.9],
  [13.5, ZP],
];
const mir = ([x, z]) => [58.6 - x, z];
const xL = (z) => {
  if (z <= SIDE[0][1]) return SIDE[0][0];
  for (let i = 0; i + 1 < SIDE.length; i++) {
    const [x0, z0] = SIDE[i],
      [x1, z1] = SIDE[i + 1];
    if (z <= z1) return x0 + ((x1 - x0) * (z - z0)) / (z1 - z0);
  }
  return SIDE[SIDE.length - 1][0];
};
const xR = (z) => 58.6 - xL(z);
/** house floor: flat rear cross aisle, a rake of straight contours (a function of z only), flat front */
const yR = (z) => (z <= 12.2 ? F1 : z >= 48.5 ? HF : HF + 2.4 * ((48.5 - z) / 36.3) ** 1.25);
const rect = (x0, z0, x1, z1) => [
  [Math.min(x0, x1), Math.min(z0, z1)],
  [Math.max(x0, x1), Math.min(z0, z1)],
  [Math.max(x0, x1), Math.max(z0, z1)],
  [Math.min(x0, x1), Math.max(z0, z1)],
];
/** house + stage outline (local), for camera boxes */
export const HALL_POLY = [
  [3.1, 7.9],
  ...SIDE,
  [13.7, ZP],
  [13.7, ZS],
  [44.9, ZS],
  [44.9, ZP],
  ...SIDE.map(mir).reverse(),
  [55.5, 7.9],
];
/** walkable rooms for elliott.js' camera boxes: [local polygon, y0, y1] */
export const ELLIOTT_ROOMS = [
  [HALL_POLY, -0.5, 17],
  [rect(3.1, 0.5, 55.5, 10.6), -0.5, 7],
  [rect(EI.HALLS[0][0], -7.0, EI.HALLS[0][1], 0.5), -0.5, 7.3],
  [rect(EI.HALLS[1][0], -7.0, EI.HALLS[1][1], 0.5), -0.5, 7.3],
  [rect(EI.VX[0], -7.0, EI.VX[1], 0.5), -0.5, 6.6],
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
// canvases (metric uvs: each tiles once per PER metres)
const PER = { tile: 0.61 };
function tileCanvas() {
  // 12 in acoustic tiles, 2 x 2 per period: white, pinhole fissures, hairline joints (the GH01 photo)
  const N = 256,
    c = cv(N, N),
    g = c.getContext('2d'),
    r = rng(29),
    h = N / 2;
  g.fillStyle = '#eceae4';
  g.fillRect(0, 0, N, N);
  for (const [st, n] of [
    ['rgba(120,116,108,0.28)', 1400],
    ['rgba(255,255,255,0.5)', 700],
  ]) {
    g.fillStyle = st;
    g.beginPath();
    for (let k = 0; k < n; k++) g.rect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 1.5);
    g.fill();
  }
  g.fillStyle = 'rgba(90,86,78,0.4)';
  for (const p of [0, h]) {
    g.fillRect(p, 0, 1, N);
    g.fillRect(0, p, N, 1);
  }
  return c;
}
function beamCanvas() {
  // stage-light beam: bright at the lamp (canvas top = v 1), fading to nothing, soft edges
  const c = cv(32, 128),
    g = c.getContext('2d');
  const v = g.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, '#ffffff');
  v.addColorStop(0.25, '#9a9a9a');
  v.addColorStop(1, '#000000');
  g.fillStyle = v;
  g.fillRect(0, 0, 32, 128);
  const hz = g.createLinearGradient(0, 0, 32, 0);
  hz.addColorStop(0, 'rgba(0,0,0,1)');
  hz.addColorStop(0.3, 'rgba(0,0,0,0)');
  hz.addColorStop(0.7, 'rgba(0,0,0,0)');
  hz.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = hz;
  g.fillRect(0, 0, 32, 128);
  return c;
}

// sign / poster atlas (512 x 256)
const AW = 512,
  AH = 256;
export const ELLIOTT_ATLAS = {
  exit: [0, 0, 128, 48],
  orch: [0, 48, 256, 48],
  balc: [256, 48, 256, 48],
  posters: Array.from({ length: 4 }, (_, i) => [i * 128, 96, 128, 160]),
};
function atlasSteps() {
  const c = cv(AW, AH),
    g = c.getContext('2d');
  g.fillStyle = '#16120f';
  g.fillRect(0, 0, AW, AH);
  // the first fillText in a font loads it (~4 ms each): one step per font on a scratch canvas first
  const steps = ['bold 18px sans-serif', 'bold 24px serif', 'italic 15px serif'].map((f) => () => {
    const p = cv(8, 8).getContext('2d');
    p.font = f;
    p.fillText('Ag', 0, 6);
  });
  // EXIT (red on black)
  steps.push(() => {
    const [x, y, w, h] = ELLIOTT_ATLAS.exit;
    g.fillStyle = '#120808';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#7a1010';
    g.lineWidth = 3;
    g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    g.fillStyle = '#ff2a1e';
    g.font = 'bold 18px sans-serif';
    g.save();
    g.translate(x + w / 2, y + 34);
    g.scale(1.9, 1.6);
    g.textAlign = 'center';
    g.fillText('EXIT', 0, 0);
    g.restore();
    g.textAlign = 'left';
  });
  // the lobby's hanging lit direction signs: white panel, black letters, an arrow
  steps.push(() => {
    for (const [k, t, dir] of [
      ['orch', 'ORCHESTRA', 1],
      ['balc', 'BALCONY', -1],
    ]) {
      const [x, y, w, h] = ELLIOTT_ATLAS[k];
      g.fillStyle = '#f4f2ea';
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle = '#1a1a1a';
      g.font = 'bold 18px sans-serif';
      g.save();
      g.translate(x + w / 2 - 14 * dir, y + 33);
      g.scale(1.45, 1.45);
      g.textAlign = 'center';
      g.fillText(t, 0, 0);
      g.restore();
      g.textAlign = 'left';
      const ax = dir > 0 ? x + w - 40 : x + 40;
      g.beginPath();
      g.moveTo(ax + dir * 22, y + 24);
      g.lineTo(ax, y + 10);
      g.lineTo(ax, y + 18);
      g.lineTo(ax - dir * 16, y + 18);
      g.lineTo(ax - dir * 16, y + 30);
      g.lineTo(ax, y + 30);
      g.lineTo(ax, y + 38);
      g.closePath();
      g.fill();
    }
  });
  // event posters for the lobby's end wall (generic programme titles)
  const PO = [
    ['#1d2a44', '#e8c46a', 'PURDUE', 'BANDS', 'Fall Concert'],
    ['#6a1f24', '#f2e6cf', 'CONVO', 'CATIONS', '2026-27 Season'],
    ['#24372b', '#d8e6c8', 'GLEE', 'CLUB', 'Holiday Show'],
    ['#2c2c2c', '#ff9a3c', 'JAZZ', 'NIGHT', 'Big Band'],
  ];
  for (let i = 0; i < 4; i++)
    steps.push(() => {
      const [x, y, w, h] = ELLIOTT_ATLAS.posters[i],
        [bg, fg, a, b, s] = PO[i],
        r = rng(90 + i);
      g.fillStyle = '#d8d2c4';
      g.fillRect(x, y, w, h);
      g.fillStyle = bg;
      g.fillRect(x + 6, y + 6, w - 12, h - 12);
      g.fillStyle = fg;
      for (let k = 0; k < 6; k++) {
        g.globalAlpha = 0.18 + r() * 0.2;
        g.beginPath();
        g.arc(x + 20 + r() * (w - 40), y + 30 + r() * 60, 6 + r() * 18, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      g.font = 'bold 24px serif';
      g.textAlign = 'center';
      g.fillText(a, x + w / 2, y + 108);
      g.fillText(b, x + w / 2, y + 132);
      g.font = 'italic 15px serif';
      g.fillText(s, x + w / 2, y + 150);
      g.textAlign = 'left';
    });
  return { c, steps };
}

// staged painters ({ c, steps }): interior.warm paints one step per item (elliottWarm), the material's first read finishes
// the rest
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
const STAGED = [['atlas', atlasSteps, 9]];
/** interior.warm items ahead of the materials: one painter step each (<= ~3 ms), in order */
export function elliottWarm() {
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

/** interior materials (lazy: each property builds its material, and its texture, on first read: interior.warm) */
export function elliottInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => {
    const s = std({ color, roughness, ...o });
    s.userData.interior = true;
    s.userData.lampLit = true;
    return s;
  };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const img = (url, rep, color, rough, o = {}) => {
    const t = hasDOM ? T(url) : null;
    const s = m(color, rough, o);
    if (t) {
      s.map = t;
      t.repeat.set(rep, rep);
    }
    return s;
  };
  const DIM = { envMapIntensity: 0.35 };
  return lazyMats({
    // lobbies (photo: rose-brown marble with horizontal veining, cream terrazzo, white tile)
    marble: () => img('hifi/univ/marble.jpg', 1 / 1.8, 0xc49a8a, 0.3, { envMapIntensity: 0.6 }),
    // cream ashlar and plaster: a weak env term (the campus environment map tinted them green-grey indoors; bake-6 nit)
    ashlar: () =>
      img('hifi/univ/marble.jpg', 1 / 1.8, 0xf8e2bc, 0.6, {
        envMapIntensity: 0.12,
        emissive: 0xf6dcb4,
        emissiveIntensity: 0.34,
      }),
    // polished cream terrazzo (photo): the shared near-white marble map (its own Texture on the shared Source, so a 0.7 m
    // repeat costs no upload) reads as fine chips rather than veins; cream tint, a little emissive washes the veining out
    terrazzo: () =>
      img('hifi/univ/marble.jpg', 1 / 0.7, 0xf0e6d2, 0.22, {
        envMapIntensity: 0.35,
        emissive: 0xf2e8d4,
        emissiveIntensity: 0.11,
      }),
    band: () =>
      m(0x9a6670, 0.35, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    inset: () =>
      m(0x4a4a4c, 0.4, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    tile: () => {
      const t = hasDOM ? tex('tile', tileCanvas) : null;
      const s = m(t ? 0xffffff : 0xeceae4, 0.95, {
        emissive: 0xfff6ea,
        emissiveIntensity: 0.08,
        envMapIntensity: 0.1,
      });
      if (t) s.map = t;
      return s;
    },
    plaster: () =>
      m(0xf2e6cf, 0.9, { envMapIntensity: 0.12, emissive: 0xf4e4c4, emissiveIntensity: 0.16 }),
    light: () => emi(0xfff4e2, 1.8),
    bronze: () => m(0x6b5234, 0.35, { metalness: 0.7 }),
    glass: () =>
      m(0x9fb4b8, 0.08, {
        transparent: true,
        opacity: 0.28,
        metalness: 0.2,
        envMapIntensity: 1.0,
        depthWrite: false,
      }),
    tint: () => m(0x1e2a30, 0.1, { metalness: 0.4, envMapIntensity: 0.9 }),
    wood: () => m(0x6a4228, 0.55),
    // house (photos: dark teal upper walls with cream fins, dark panelled base, red seats, tan under-balcony soffit)
    panel: () => m(0x2a2524, 0.8, DIM),
    wallD: () => m(0x23383a, 0.85, DIM),
    fin: () => m(0xd9cfb6, 0.8),
    ceil: () => m(0x161517, 0.92),
    beam: () => m(0x2a2522, 0.88),
    soffit: () => m(0xb89a74, 0.9, { emissive: 0xffe2b8, emissiveIntensity: 0.05 }),
    carpet: () => m(0x3a2224, 0.97, DIM),
    seat: () => m(0x7a2228, 0.9, DIM),
    shell: () => m(0x4a1418, 0.85, DIM),
    black: () => m(0x0c0c0d, 0.95),
    prosc: () => m(0x151314, 0.8, { envMapIntensity: 0.25 }),
    planks: () => img('hifi/elliott/stage-planks.jpg', 0.35, 0xb8a690, 0.6),
    cove: () => emi(0xffd49a, 1.6),
    blueLT: () => emi(0x6f9bff, 2.6),
    atlas: () => {
      const t = hasDOM ? tex('atlas', finish('atlas', atlasSteps)) : null;
      const s = m(
        t ? 0xffffff : 0x2a2e34,
        0.6,
        t ? { emissive: 0xffffff, emissiveIntensity: 0.55, emissiveMap: t } : {},
      );
      if (t) s.map = t;
      return s;
    },
    // (not flagged userData.interior: hifi/index.js would give it the interior env probe, and on a MeshBasicMaterial the
    // envMap multiplies the colour to black)
    beamB: () =>
      new MeshBasicMaterial({
        color: 0x8fa6ff,
        map: hasDOM ? tex('beam', beamCanvas) : null,
        transparent: true,
        opacity: 0.4,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      }),
  });
}

// ---------------------------------------------------------------------------------------------------------------------------
/**
 * The whole interior on kit K (createInterior with origin O, yaw TH, base 0). dry: colliders, lights, nav only (the eager
 * pass in elliott.js); otherwise geometry only (the lazy build). Deterministic: both passes walk the same plan. A generator:
 * it yields between parts and every few rows (run it with interior-kit runPlan).
 */
export function* elliottPlan(K, dry = false) {
  const B = (k) => K.buf(k);
  const Q = (k, a, b, c, d, n, uvs) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs);
    else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
  };
  /** vertical quad p -> q ([x, z]) from y0 to y1 (or per-end [ya0, yb0] / [ya1, yb1]) facing n ([x, z]); metric uvs */
  const Vq = (k, p, q, y0, y1, n) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]),
      [a0, b0] = Array.isArray(y0) ? y0 : [y0, y0],
      [a1, b1] = Array.isArray(y1) ? y1 : [y1, y1];
    Q(
      k,
      [p[0], a0, p[1]],
      [q[0], b0, q[1]],
      [q[0], b1, q[1]],
      [p[0], a1, p[1]],
      [n[0], 0, n[1]],
      [
        [0, a0],
        [L, b0],
        [L, b1],
        [0, a1],
      ],
    );
  };
  /** horizontal quad over four [x, z] points at y, facing up (1) or down (-1) */
  const Hq = (k, a, b, c, d, y, up) =>
    Q(
      k,
      [a[0], y, a[1]],
      [b[0], y, b[1]],
      [c[0], y, c[1]],
      [d[0], y, d[1]],
      [0, up, 0],
      [a, b, c, d],
    );
  const Hr = (k, x0, z0, x1, z1, y, up) => Hq(k, [x0, z0], [x1, z0], [x1, z1], [x0, z1], y, up);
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
  const rb = (k, cx, cy, cz, sx, sy, sz, ry = 0) => {
    if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry);
  };
  const col = (x0, z0, x1, z1, y0, y1, o = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, o);
  const floorC = (x0, z0, x1, z1, y) =>
    col(x0, z0, x1, z1, y - 0.3, y, { noNav: true, noProxy: true });
  const disc = (k, x, z, y, r, seg = 8, up = -1) => {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2,
        a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r],
        q = [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r];
      if (!dry) {
        const Bf = B(k),
          c = [x, y, z];
        if (dot(crs(sub(p, c), sub(q, c)), [0, up, 0]) >= 0)
          Bf.tri(c, p, q, [x, z], [p[0], p[2]], [q[0], q[2]]);
        else Bf.tri(c, q, p, [x, z], [q[0], q[2]], [p[0], p[2]]);
      }
    }
  };
  /** convex polygon fill at y (fan from the centroid) */
  const fan = (k, poly, y, up) => {
    if (dry) return;
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length,
      cz = poly.reduce((s, p) => s + p[1], 0) / poly.length,
      Bf = B(k);
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i],
        q = poly[(i + 1) % poly.length],
        a = [cx, y, cz],
        b = [p[0], y, p[1]],
        c = [q[0], y, q[1]];
      if (dot(crs(sub(b, a), sub(c, a)), [0, up, 0]) >= 0) Bf.tri(a, b, c, [cx, cz], p, q);
      else Bf.tri(a, c, b, [cx, cz], q, p);
    }
  };
  // atlas quad centred at c ([x, y, z]), w x h, facing n ([x, z])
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
  const cell = (c, w, h, n, cl) => {
    const r = [n[1], -n[0]],
      hw = w / 2,
      hh = h / 2,
      P = (a, b) => [c[0] + r[0] * a, c[1] + b, c[2] + r[1] * a];
    Q('atlas', P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), [n[0], 0, n[1]], cellUV(cl));
  };
  const exitSign = (x, y, z, n) => {
    rb(
      'black',
      x - n[0] * 0.03,
      y,
      z - n[1] * 0.03,
      Math.abs(n[1]) * 0.66 + 0.06,
      0.28,
      Math.abs(n[0]) * 0.66 + 0.06,
    );
    cell([x + n[0] * 0.01, y, z + n[1] * 0.01], 0.6, 0.24, n, ELLIOTT_ATLAS.exit);
  };
  /** wall runs along an axis line between openings: f(a, b) per solid run; a, b: [x, z]; cuts: [[c0, c1]] along the axis */
  const runs = (a, b, cuts, f) => {
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1,
      lo = Math.min(a[ax], b[ax]),
      hi = Math.max(a[ax], b[ax]),
      at = (s) => (ax === 0 ? [s, a[1]] : [a[0], s]);
    let s = lo;
    for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) {
      if (c0 > s + 0.02) f(at(s), at(Math.min(c0, hi)));
      s = Math.max(s, c1);
    }
    if (hi > s + 0.02) f(at(s), at(hi));
  };
  const WARM = 0xfff1dc;

  // ======================= vestibule GH03 (porch -> GH01) =======================
  const [vx0, vx1] = EI.VX;
  {
    Hr('terrazzo', vx0, EI.ZO, vx1, 0.5, GY, 1);
    floorC(vx0, -9.7, vx1, 0.5, GY);
    Hr('tile', vx0, EI.ZO, vx1, 0.0, GC, -1);
    for (const x of [vx0, vx1]) {
      const s = x < AX ? 1 : -1;
      Vq('marble', [x, EI.ZO], [x, 0.0], GY, GC, [s, 0]);
    }
    for (let z = -4.2; z < 0; z += 1.6)
      K.fixtureStrip([vx0 + 1.2, z], [vx1 - 1.2, z], GC, { w: 0.14, mat: 'light', housing: false });
    if (!dry) K.lightPool(AX, -2.4, 3.2, { y: GY + 0.012, color: WARM, intensity: 0.3, sx: 1.2 });
    // mauve band and a dark inset square (the GH01 floor family)
    Hr('band', vx0 + 0.5, EI.ZO + 0.6, vx1 - 0.5, EI.ZO + 0.9, GY + 0.002, 1);
    Hr('band', vx0 + 0.5, -0.9, vx1 - 0.5, -0.6, GY + 0.002, 1);
    Hr('inset', AX - 0.6, -3.0, AX + 0.6, -1.8, GY + 0.002, 1);
    // outer doors (z -5.2): the glass and frames are the shell's (elliott.js); colliders for the closed side leaves
    col(vx0, EI.ZO - 0.06, AX - 1.6, EI.ZO + 0.06, 0, GC);
    col(AX + 1.6, EI.ZO - 0.06, vx1, EI.ZO + 0.06, 0, GC);
    col(AX - 1.6, EI.ZO - 0.06, AX + 1.6, EI.ZO + 0.06, 2.45, GC, { noNav: true });
    // inner doors (z 0.25): bronze frames, closed side leaves, two open centre leaves, a glass transom
    const ZI = EI.ZI;
    for (const x of [vx0, AX - 1.6, AX, AX + 1.6, vx1])
      bx('bronze', x - 0.05, GY, ZI - 0.06, x + 0.05, 2.45, ZI + 0.06);
    bx('bronze', vx0, 2.4, ZI - 0.07, vx1, 2.5, ZI + 0.07);
    bx('bronze', vx0, GC - 0.06, ZI - 0.07, vx1, GC, ZI + 0.07);
    for (const [a, b] of [
      [vx0, AX - 1.6],
      [AX + 1.6, vx1],
    ]) {
      Vq('glass', [a + 0.05, ZI], [b - 0.05, ZI], GY + 0.12, 2.4, [0, 1]);
      bx('bronze', a + 0.05, GY, ZI - 0.03, b - 0.05, GY + 0.12, ZI + 0.03);
      bx('bronze', (a + b) / 2 - 0.25, 1.0, ZI - 0.06, (a + b) / 2 + 0.25, 1.04, ZI + 0.06);
    }
    Vq('glass', [vx0, ZI], [vx1, ZI], 2.5, GC - 0.06, [0, 1]);
    for (const [hx, s] of [
      [AX - 1.6, 1],
      [AX + 1.6, -1],
    ]) {
      // open leaves swung into GH01, against the frame
      const p = [hx + s * 0.05, ZI + 0.06],
        q = [hx + s * 0.08, ZI + 1.5];
      Vq('glass', p, q, GY + 0.12, 2.4, [s, 0]);
      bx(
        'bronze',
        Math.min(p[0], q[0]) - 0.03,
        GY,
        p[1],
        Math.max(p[0], q[0]) + 0.03,
        GY + 0.12,
        q[1],
      );
      bx('bronze', Math.min(p[0], q[0]) - 0.03, 2.36, p[1], Math.max(p[0], q[0]) + 0.03, 2.4, q[1]);
    }
    col(vx0, ZI - 0.06, AX - 1.6, ZI + 0.06, 0, GC);
    col(AX + 1.6, ZI - 0.06, vx1, ZI + 0.06, 0, GC);
    col(AX - 1.6, ZI - 0.06, AX + 1.6, ZI + 0.06, 2.45, GC, { noNav: true });
    for (const [hx, s] of [
      [AX - 1.6, 1],
      [AX + 1.6, -1],
    ])
      col(hx + s * 0.02, ZI + 0.06, hx + s * 0.12, ZI + 1.5, 0, 2.4, { noNav: true });
    // vestibule side walls (shared with the stair halls / bridge bay above)
    col(EI.HALLS[0][1], -7.0, vx0, 0.5, 0, SC);
    col(vx1, -7.0, EI.HALLS[1][0], 0.5, 0, SC);
    // ceiling slab (the bridge bay floor)
    col(vx0, -7.0, vx1, 0.5, GC, F1, { noNav: true, noProxy: true });
  }
  yield;

  // ======================= ground lobby GH01 =======================
  const G = { x0: 6.0, z0: 0.5, x1: 53.0, z1: 7.4 };
  const NE_CUTS = [
    [15.6, 25.0],
    [vx0, vx1],
    [33.4, 42.8],
  ];
  {
    Hr('terrazzo', G.x0, G.z0, G.x1, G.z1, GY, 1);
    floorC(G.x0, G.z0, G.x1, G.z1, GY);
    if (!dry) {
      // mauve bands along both long walls, two thin centre lines with dark square insets every 1.8 m (photo)
      for (const z of [G.z0 + 0.5, G.z1 - 0.8])
        Hr('band', G.x0 + 0.5, z, G.x1 - 0.5, z + 0.3, GY + 0.002, 1);
      const zc = (G.z0 + G.z1) / 2;
      for (const z of [zc - 0.75, zc + 0.69])
        Hr('band', G.x0 + 1.2, z, G.x1 - 1.2, z + 0.06, GY + 0.002, 1);
      for (let x = G.x0 + 1.5; x < G.x1 - 1.2; x += 1.8)
        Hr('inset', x - 0.25, zc - 0.25, x + 0.25, zc + 0.25, GY + 0.002, 1);
    }
    // acoustic tile ceiling with two continuous light lines
    Hr('tile', G.x0, G.z0, G.x1, G.z1, GC, -1);
    for (const z of [2.3, 5.6])
      K.fixtureStrip([G.x0 + 0.5, z], [G.x1 - 0.5, z], GC, {
        w: 0.16,
        mat: 'light',
        housing: false,
      });
    // NE wall (z 0.5): marble between the stair-hall and vestibule openings; piers; dark base
    runs([G.x0, G.z0], [G.x1, G.z0], NE_CUTS, (a, b) => {
      Vq('marble', a, b, GY, GC, [0, 1]);
      bx('inset', a[0], GY, G.z0, b[0], GY + 0.1, G.z0 + 0.012);
    });
    for (const [c0, c1] of NE_CUTS) {
      for (const x of [c0, c1]) {
        const s = x === c0 ? -1 : 1;
        Vq('marble', [x, 0.0], [x, G.z0], GY, GC, [s, 0]);
      }
      if (c0 !== vx0) Vq('marble', [c0, G.z0], [c1, G.z0], GC - 0.25, GC, [0, 1]); // the lintel below the landing soffit
    }
    col(G.x0, 0.0, 15.6, G.z0, 0, F1);
    col(25.0, 0.0, vx0, G.z0, 0, F1);
    col(vx1, 0.0, 33.4, G.z0, 0, F1);
    col(42.8, 0.0, G.x1, G.z0, 0, F1);
    // GH02 / GH04: closed glass doors to shallow lit side vestibules (plan)
    for (const xc of [11.0, 47.9]) {
      bx('tint', xc - 1.7, GY, G.z0 - 0.42, xc + 1.7, 2.45, G.z0 - 0.4);
      Vq('light', [xc - 1.7, G.z0 - 0.41], [xc + 1.7, G.z0 - 0.41], GY + 0.3, 2.3, [0, 1]);
      for (const x of [xc - 1.6, xc, xc + 1.6])
        bx('bronze', x - 0.05, GY, G.z0 - 0.06, x + 0.05, 2.45, G.z0 + 0.04);
      bx('bronze', xc - 1.65, 2.4, G.z0 - 0.06, xc + 1.65, 2.5, G.z0 + 0.04);
      Vq('glass', [xc - 1.6, G.z0 - 0.01], [xc + 1.6, G.z0 - 0.01], GY, 2.4, [0, 1]);
      for (const s of [-1, 1])
        bx('bronze', xc + s * 0.15 - 0.02, 0.9, G.z0, xc + s * 0.15 + 0.02, 1.6, G.z0 + 0.06);
      exitSign(xc, 2.75, G.z0 + 0.04, [0, 1]);
    }
    // SW wall (z 7.4): marble, paired wood doors (closed)
    const SWD = [10.2, 21.0, 37.4, 48.4];
    runs(
      [G.x0, G.z1],
      [G.x1, G.z1],
      SWD.map((x) => [x - 0.95, x + 0.95]),
      (a, b) => Vq('marble', a, b, GY, GC, [0, -1]),
    );
    for (const x of SWD) {
      Vq('marble', [x - 0.95, G.z1], [x + 0.95, G.z1], 2.35, GC, [0, -1]);
      bx('bronze', x - 0.95, GY, G.z1 - 0.06, x + 0.95, 2.45, G.z1);
      bx('wood', x - 0.9, GY, G.z1 - 0.09, x - 0.02, 2.35, G.z1 - 0.04);
      bx('wood', x + 0.02, GY, G.z1 - 0.09, x + 0.9, 2.35, G.z1 - 0.04);
      for (const s of [-1, 1])
        bx(
          'bronze',
          x + s * 0.12 - 0.02,
          0.95,
          G.z1 - 0.13,
          x + s * 0.12 + 0.02,
          1.25,
          G.z1 - 0.09,
        );
    }
    bx('inset', G.x0, GY, G.z1 - 0.012, G.x1, GY + 0.1, G.z1);
    col(G.x0, G.z1, G.x1, G.z1 + 0.3, 0, F1);
    // ends: closed stair doors; the NW end is the poster wall (photo)
    for (const [x, s] of [
      [G.x0, 1],
      [G.x1, -1],
    ]) {
      Vq('marble', [x, G.z0], [x, G.z1], GY, GC, [s, 0]);
      const zc = 5.6;
      bx('wood', x + s * 0.02, GY, zc - 0.85, x + s * 0.06, 2.3, zc + 0.85);
      bx('bronze', x + s * 0.02, 2.3, zc - 0.9, x + s * 0.07, 2.38, zc + 0.9);
      exitSign(x + s * 0.06, 2.65, zc, [s, 0]);
      col(x - (s > 0 ? 0.3 : 0), G.z0, x + (s > 0 ? 0 : 0.3), G.z1, 0, F1);
    }
    for (let i = 0; i < 4; i++) {
      const z = 1.3 + i * 0.95;
      bx('bronze', G.x0 + 0.01, 1.05, z - 0.4, G.x0 + 0.03, 2.07, z + 0.4);
      cell([G.x0 + 0.035, 1.56, z], 0.72, 0.9, [1, 0], ELLIOTT_ATLAS.posters[i]);
    }
    // hanging lit direction signs
    for (const [x, k] of [
      [20.3, 'orch'],
      [38.1, 'balc'],
    ]) {
      rb('bronze', x, 2.86, 3.9, 0.02, 0.28, 0.02);
      rb('light', x, 2.55, 3.9, 1.5, 0.34, 0.1);
      for (const s of [-1, 1])
        cell([x, 2.55, 3.9 + s * 0.055], 1.42, 0.27, [0, s], ELLIOTT_ATLAS[k]);
    }
    if (!dry)
      for (let x = 9; x < 52; x += 5.5)
        K.lightPool(x, 4.0, 3.0, { y: GY + 0.012, color: WARM, intensity: 0.22, sx: 1.3 });
  }
  yield;

  // ======================= imperial stair halls =======================
  for (const [hx0, hx1] of EI.HALLS) {
    const xc = (hx0 + hx1) / 2,
      zl = -4.72,
      zu = -2.2,
      zb = -7.0;
    // ground under the upper landing, the half landing (solid below), the upper landing slab
    Hr('terrazzo', hx0, zu, hx1, 0.5, GY, 1);
    floorC(hx0, zu, hx1, 0.5, GY);
    Hr('terrazzo', hx0, zb, hx1, zl, LY, 1);
    col(hx0, zb, hx1, zl, 0, LY, { noNav: true });
    Hr('terrazzo', hx0, zu, hx1, 0.5, F1, 1);
    Hr('plaster', hx0, zu, hx1, 0.5, F1 - 0.3, -1);
    Vq('marble', [hx0, zu], [hx1, zu], F1 - 0.3, F1, [0, -1]);
    col(hx0, zu, hx1, 0.5, F1 - 0.3, F1, { noNav: true, noProxy: true });
    // side flights (up towards -z) and the central flight (up towards +z), terrazzo treads, dark risers, bronze rails
    const SM = {
      mat: 'terrazzo',
      riserMat: 'panel', // dark, and no polygon offset (with 'inset' the flight's back face won over the marble in front)
      stringerMat: 'marble',
      railMat: 'bronze',
      surface: 'stone',
    };
    for (const x of [hx0 + 0.7, hx1 - 0.7])
      K.stairs({ x, z: zu, dir: Math.PI, width: 1.4, y0: GY, rise: LY - GY, tread: 0.28, ...SM });
    K.stairs({ x: xc, z: zl, dir: 0, width: 6.6, y0: LY, rise: F1 - LY, tread: 0.28, ...SM });
    // marble up to the landing soffit, 8 mm proud of the kit's back face under the flight top (read flat grey; bake-6 nit)
    Vq('marble', [xc - 3.3, zu + 0.008], [xc + 3.3, zu + 0.008], GY, F1 - 0.3, [0, 1]);
    col(xc - 3.3, zl, xc + 3.3, zu, 0, LY, { noNav: true });
    // knee walls between the flights (sloped tops), rails on the upper landing over the side-flight wells
    for (const [a, b] of [
      [hx0 + 1.4, xc - 3.3],
      [xc + 3.3, hx1 - 1.4],
    ]) {
      const t0 = LY + 1.0,
        t1 = F1 + 1.0;
      for (const x of [a, b])
        Vq('marble', [x, zl], [x, zu], [GY, GY], [t0, t1], [x === a ? -1 : 1, 0]);
      Q('bronze', [a, t0, zl], [b, t0, zl], [b, t1, zu], [a, t1, zu], [0, 1, 0]);
      Vq('marble', [a, zl], [b, zl], LY, t0, [0, -1]);
      for (let i = 0; i < 3; i++) {
        const z0 = zl + (i * (zu - zl)) / 3,
          z1 = zl + ((i + 1) * (zu - zl)) / 3;
        col(a, z0, b, z1, 0, t0 + ((i + 1) * (t1 - t0)) / 3);
      }
    }
    for (const [a, b] of [
      [hx0, hx0 + 1.4],
      [hx1 - 1.4, hx1],
    ])
      K.railing([a, zu + 0.05], [b, zu + 0.05], { y0: F1, h: 1.0, mat: 'bronze', every: 0.7 });
    // linings: marble to 4.0, cream ashlar above (photo); a bronze line; plaster ceiling with a lit panel
    const lin = (p, q, n, y0 = GY) => {
      Vq('marble', p, q, y0, 4.0, n);
      Vq('bronze', p, q, 4.0, 4.06, n);
      Vq('ashlar', p, q, 4.06, SC, n);
    };
    lin([hx0, zb], [hx0, 0.0], [1, 0]);
    lin([hx1, zb], [hx1, 0.0], [-1, 0]);
    lin([hx0, zb], [hx1, zb], [0, 1]);
    Vq('plaster', [hx0, 0.0], [hx1, 0.0], C1, SC, [0, -1]);
    Hr('plaster', hx0, zb, hx1, 0.0, SC, -1);
    Hr('light', xc - 1.8, -4.6, xc + 1.8, -2.6, SC - 0.01, -1);
    if (!dry) {
      K.lightPool(xc, -5.9, 3.2, { y: LY + 0.012, color: WARM, intensity: 0.22, sx: 1.4 });
      K.lightPool(xc, -0.9, 3.0, { y: F1 + 0.012, color: WARM, intensity: 0.2, sx: 1.4 });
    }
    // walls (colliders): outer side, back (the shell solids stand behind them)
    if (hx0 < AX) col(hx0 - 0.3, zb, hx0, 0.0, 0, SC);
    else col(hx1, zb, hx1 + 0.3, 0.0, 0, SC);
    col(hx0, zb - 0.3, hx1, zb, 0, SC);
    // the stair-hall opening into 1H01 at the upper landing (piers either side)
    col(hx0, 0.0, hx0 + 0.4, 0.5, F1, C1);
    col(hx1 - 0.4, 0.0, hx1, 0.5, F1, C1);
    col(hx0, 0.0, hx1, 0.5, C1, SC, { noNav: true });
    yield;
  }

  // ======================= first-floor lobby 1H01 + bridge bay 1H06 =======================
  const U = { x0: 5.3, z0: 0.5, x1: 53.3, z1: 7.7 };
  {
    Hr('terrazzo', U.x0, U.z0, U.x1, U.z1, F1, 1);
    col(U.x0, U.z0, U.x1, U.z1, GC, F1, { noNav: true, noProxy: true });
    if (!dry) {
      for (const z of [U.z0 + 0.5, U.z1 - 0.8])
        Hr('band', U.x0 + 0.5, z, U.x1 - 0.5, z + 0.3, F1 + 0.002, 1);
      const zc = (U.z0 + U.z1) / 2;
      for (let x = U.x0 + 1.6; x < U.x1 - 1.2; x += 2.4)
        Hr('inset', x - 0.3, zc - 0.3, x + 0.3, zc + 0.3, F1 + 0.002, 1);
    }
    Hr('tile', U.x0, U.z0, U.x1, U.z1, C1, -1);
    for (const z of [2.4, 5.8])
      K.fixtureStrip([U.x0 + 0.5, z], [U.x1 - 0.5, z], C1, {
        w: 0.16,
        mat: 'light',
        housing: false,
      });
    // NE wall: openings to the two upper landings and the bridge bay; marble dado, cream ashlar above
    const UC = [
      [EI.HALLS[0][0] + 0.4, EI.HALLS[0][1] - 0.4],
      [vx0, vx1],
      [EI.HALLS[1][0] + 0.4, EI.HALLS[1][1] - 0.4],
    ];
    const face = (a, b, n, y1 = C1) => {
      Vq('marble', a, b, F1, F1 + 1.2, n);
      Vq('bronze', a, b, F1 + 1.2, F1 + 1.25, n);
      Vq('ashlar', a, b, F1 + 1.25, y1, n);
    };
    runs([U.x0, U.z0], [U.x1, U.z0], UC, (a, b) => face(a, b, [0, 1]));
    for (const [c0, c1] of UC) {
      Vq('ashlar', [c0, U.z0], [c1, U.z0], C1 - 0.3, C1, [0, 1]);
      for (const x of [c0, c1])
        Vq('marble', [x, 0.0], [x, U.z0], F1, C1 - 0.3, [x === c0 ? -1 : 1, 0]);
    }
    col(U.x0, 0.0, EI.HALLS[0][0], U.z0, F1, C1);
    col(EI.HALLS[1][1], 0.0, U.x1, U.z0, F1, C1);
    col(vx0, 0.0, vx1, U.z0, C1 - 0.3, BS, { noNav: true });
    // ends: paired wood doors to the stairs (closed), ashlar (photo IMG_0449)
    for (const [x, s] of [
      [U.x0, 1],
      [U.x1, -1],
    ]) {
      face([x, U.z0], [x, U.z1], [s, 0]);
      const zc = (U.z0 + U.z1) / 2;
      bx('bronze', x + s * 0.01, F1, zc - 1.0, x + s * 0.06, F1 + 2.5, zc + 1.0);
      bx('wood', x + s * 0.03, F1, zc - 0.92, x + s * 0.08, F1 + 2.4, zc - 0.02);
      bx('wood', x + s * 0.03, F1, zc + 0.02, x + s * 0.08, F1 + 2.4, zc + 0.92);
      exitSign(x + s * 0.07, F1 + 2.75, zc, [s, 0]);
      col(x - (s > 0 ? 0.3 : 0), U.z0, x + (s > 0 ? 0 : 0.3), U.z1, F1, C1);
    }
    // SW wall (z 7.7): the passages to the house (2.0 x 2.4), ashlar between
    const PC = EI.PASS.map((x) => [x - 1.0, x + 1.0]);
    runs([U.x0, U.z1], [U.x1, U.z1], PC, (a, b) => face(a, b, [0, -1]));
    for (const [c0, c1] of PC) Vq('ashlar', [c0, U.z1], [c1, U.z1], F1 + 2.4, C1, [0, -1]);
    for (const x of EI.PASS) {
      cell([x, F1 + 2.62, U.z1 - 0.02], 1.5, 0.28, [0, -1], ELLIOTT_ATLAS.orch);
      bx('bronze', x - 1.06, F1, U.z1 - 0.04, x - 1.0, F1 + 2.46, U.z1);
      bx('bronze', x + 1.0, F1, U.z1 - 0.04, x + 1.06, F1 + 2.46, U.z1);
      bx('bronze', x - 1.06, F1 + 2.4, U.z1 - 0.04, x + 1.06, F1 + 2.46, U.z1);
    }
    if (!dry)
      for (let x = 8.5; x < 52; x += 6)
        K.lightPool(x, 4.1, 3.2, { y: F1 + 0.012, color: WARM, intensity: 0.2, sx: 1.3 });
    // bridge bay 1H06 (to the Hovde bridge: closed doors at z -7.0)
    Hr('terrazzo', vx0, -7.0, vx1, U.z0, F1, 1);
    Hr('tile', vx0, -7.0, vx1, 0.0, C1, -1);
    Hr('plaster', vx0, -7.0, vx1, 0.0, GC, -1); // (vestibule side: the tile is drawn above; this is the slab's soffit edge)
    for (const x of [vx0, vx1]) {
      const s = x < AX ? 1 : -1;
      face([x, -7.0], [x, 0.0], [s, 0]);
    }
    face([vx0, -7.0], [vx1, -7.0], [0, 1]);
    for (const x of [AX - 1.0, AX + 1.0])
      bx('tint', x - 0.95, F1, -6.99, x + 0.95, F1 + 2.4, -6.95);
    for (const x of [AX - 1.95, AX, AX + 1.95])
      bx('bronze', x - 0.05, F1, -6.99, x + 0.05, F1 + 2.45, -6.92);
    bx('bronze', AX - 2.0, F1 + 2.4, -6.99, AX + 2.0, F1 + 2.5, -6.92);
    exitSign(AX, F1 + 2.8, -6.94, [0, 1]);
    K.fixtureStrip([AX, -6.2], [AX, -0.6], C1, { w: 0.16, mat: 'light', housing: false });
    col(vx0, -7.3, vx1, -7.0, F1, BS);
  }
  yield;

  // ======================= back wall, passages, booth =======================
  const zf = U.z1,
    zh = ZB;
  {
    floorC(3.1, zf, 55.5, 12.2, F1);
    const PC = EI.PASS.map((x) => [x - 1.0, x + 1.0]);
    // solid blocks between the passages (z 7.7 .. 10.6, to the balcony soffit)
    runs([3.1, zf], [55.5, zf], PC, (a, b) => col(a[0], zf, b[0], zh, F1, BS));
    for (const [c0, c1] of PC) {
      col(c0, zf, c1, zh, F1 + 2.4, BS, { noNav: true });
      Hr('terrazzo', c0, zf, c1, zh, F1, 1);
      Hr('plaster', c0, zf, c1, zh, F1 + 2.4, -1);
      Vq('panel', [c0, zf], [c0, zh], F1, F1 + 2.4, [1, 0]);
      Vq('panel', [c1, zf], [c1, zh], F1, F1 + 2.4, [-1, 0]);
      exitSign((c0 + c1) / 2, F1 + 2.62, zh + 0.04, [0, 1]);
    }
    // house face of the back wall (dark panel), balcony soffit above
    runs([3.1, zh], [55.5, zh], PC, (a, b) => Vq('panel', a, b, F1, BS, [0, 1]));
    for (const [c0, c1] of PC) Vq('panel', [c0, zh], [c1, zh], F1 + 2.4, BS, [0, 1]);
    // the sound / lighting booth, protruding into the house, a dark window
    const [b0, b1, bz] = EI.BOOTH;
    col(b0, zh, b1, bz, F1, BS);
    Vq('panel', [b0, bz], [b1, bz], F1, F1 + 1.1, [0, 1]);
    Vq('tint', [b0, bz], [b1, bz], F1 + 1.1, F1 + 2.4, [0, 1]);
    Vq('panel', [b0, bz], [b1, bz], F1 + 2.4, BS, [0, 1]);
    Vq('panel', [b0, zh], [b0, bz], F1, BS, [-1, 0]);
    Vq('panel', [b1, zh], [b1, bz], F1, BS, [1, 0]);
    bx('bronze', b0, F1 + 1.1, bz, b1, F1 + 1.16, bz + 0.12);
  }
  yield;

  // ======================= house: floor, side walls, ceiling =======================
  const HOUSE = [...SIDE, ...SIDE.map(mir).reverse()];
  {
    // rear cross aisle (flat), the rake in 0.95 m strips (smooth visual surface, stepped colliders), the flat front
    Q(
      'carpet',
      [3.1, F1, zh],
      [55.5, F1, zh],
      [xR(12.2), F1, 12.2],
      [xL(12.2), F1, 12.2],
      [0, 1, 0],
    );
    const ZR = [];
    for (let z = 12.2; z < 48.5 - 1e-6; z += 0.95) ZR.push(z);
    ZR.push(48.5);
    for (let i = 0; i + 1 < ZR.length; i++) {
      const za = ZR[i],
        zb = ZR[i + 1],
        ya = yR(za),
        yb = yR(zb);
      Q(
        'carpet',
        [xL(za), ya, za],
        [xR(za), ya, za],
        [xR(zb), yb, zb],
        [xL(zb), yb, zb],
        [0, 1, 0],
        [
          [xL(za), za],
          [xR(za), za],
          [xR(zb), zb],
          [xL(zb), zb],
        ],
      );
      const ym = yR((za + zb) / 2);
      K.collide(
        [
          [xL(za) - 0.3, za],
          [xR(za) + 0.3, za],
          [xR(zb) + 0.3, zb],
          [xL(zb) - 0.3, zb],
        ],
        ym - 0.3,
        ym,
        { noNav: true, noProxy: true },
      );
    }
    const FR = [
      [xL(48.5), 48.5],
      ...SIDE.filter(([, z]) => z > 48.5),
      ...SIDE.filter(([, z]) => z > 48.5)
        .map(mir)
        .reverse(),
      [xR(48.5), 48.5],
    ];
    fan('carpet', FR, HF, 1);
    K.collide(FR, HF - 0.3, HF, { noNav: true, noProxy: true });
    yield;
    // side walls: dark panelled base to floor + 3.2 with closed exit doors, dark teal above, cream fins (photo)
    const yF = (z) => yR(z);
    for (const s of [1, -1]) {
      const P = s > 0 ? [[3.1, 7.9], ...SIDE] : [[3.1, 7.9], ...SIDE].map(mir);
      let acc = 0;
      for (let i = 0; i + 1 < P.length; i++) {
        const a = P[i],
          b = P[i + 1],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]),
          t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        let n = [-t[1], t[0]];
        if (n[0] * (XC - a[0]) < 0) n = [-n[0], -n[1]];
        const ta = a[1] < zh ? BS : yF(a[1]) + 3.2,
          tb = b[1] < zh ? BS : yF(b[1]) + 3.2;
        Vq('panel', a, b, 0.9, [ta, tb], n);
        Vq('wallD', a, b, [ta, tb], HC, n);
        K.collide(
          [a, b, [b[0] - n[0] * 0.3, b[1] - n[1] * 0.3], [a[0] - n[0] * 0.3, a[1] - n[1] * 0.3]],
          0.5,
          HC,
          { noProxy: true },
        );
        if (!dry) {
          // fins every 2.4 m along the wall, from the base top to 15.0
          for (let u = (2.4 - (acc % 2.4)) % 2.4; u < L - 0.3; u += 2.4) {
            const p = [a[0] + t[0] * u, a[1] + t[1] * u],
              y0 = p[1] < zh ? BS : yF(p[1]) + 3.2,
              ry = Math.atan2(t[0], t[1]) - Math.PI / 2;
            rb(
              'fin',
              p[0] + n[0] * 0.12,
              (y0 + 15.0) / 2,
              p[1] + n[1] * 0.12,
              0.9,
              15.0 - y0,
              0.25,
              ry,
            );
          }
          // base panel joints (thin dark verticals every 1.2 m)
          for (let u = 0.6; u < L - 0.2; u += 1.2) {
            const p = [a[0] + t[0] * u, a[1] + t[1] * u];
            if (p[1] < zh) continue;
            const yb = yF(p[1]),
              ry = Math.atan2(t[0], t[1]) - Math.PI / 2;
            rb('black', p[0] + n[0] * 0.01, yb + 1.6, p[1] + n[1] * 0.01, 0.04, 3.2, 0.03, ry);
          }
        }
        acc += L;
      }
      // closed exit doors with EXIT signs (z 22 and 39)
      for (const z of [22, 39]) {
        const x = s > 0 ? xL(z) : xR(z),
          z0 = z - 0.95,
          z1 = z + 0.95,
          xa = s > 0 ? xL(z0) : xR(z0),
          xb = s > 0 ? xL(z1) : xR(z1),
          y0 = yF(z),
          d = s * 0.05;
        Q(
          'wood',
          [xa + d, y0, z0],
          [xb + d, yF(z1), z1],
          [xb + d, y0 + 2.3, z1],
          [xa + d, y0 + 2.3, z0],
          [s, 0, 0],
        );
        exitSign(x + s * 0.08, y0 + 2.7, z, [s, 0]);
      }
    }
    yield;
    // ceiling: near-black, transverse beams, round blue lenses (the concert photo)
    fan('ceil', [[3.1, 7.9], ...HOUSE, [55.5, 7.9]], HC, -1);
    Vq('wallD', [3.1, 7.9], [55.5, 7.9], BS, HC, [0, 1]);
    if (!dry) {
      for (const z of [14, 20, 26, 32, 38, 44, 50])
        bx('beam', xL(z) + 0.1, HC - 0.6, z - 0.3, xR(z) - 0.1, HC, z + 0.3);
      for (const z of [17, 23, 29, 35, 41, 47])
        for (let x = xL(z) + 3; x < xR(z) - 2; x += 5.2) disc('blueLT', x, z, HC - 0.02, 0.3, 8);
    }
    yield;
    // proscenium face above the opening, the black frame
    Vq('wallD', [13.5, ZP], [45.1, ZP], 15.0, HC, [0, -1]);
    bx('prosc', 13.3, SY, ZP - 0.3, 14.2, 15.0, ZP + 0.2);
    bx('prosc', 44.4, SY, ZP - 0.3, 45.3, 15.0, ZP + 0.2);
    bx('prosc', 13.3, 14.4, ZP - 0.3, 45.3, 15.0, ZP + 0.2);
    col(0.5, ZP, 14.2, ZP + 0.6, 0, HC);
    col(44.4, ZP, 58.1, ZP + 0.6, 0, HC);
    col(14.2, ZP, 44.4, ZP + 0.6, 14.4, HC, { noNav: true });
    if (!dry) {
      yield;
      for (const z of [13.0, 16.5, 20.0])
        for (let x = 7; x < 52; x += 6)
          K.lightPool(x, z, 3.0, { y: yR(z) + 0.02, color: 0xffd8a8, intensity: 0.16 });
    }
  }
  yield;

  // ======================= house: seats, aisles, mix position =======================
  const [CX, CZ] = EI.C;
  const AIS = [-18, -6, 6, 18].map((a) => a * D2R);
  const inSeat = (x, z) => {
    if (z < 12.6 || z > 48.2) return false;
    if (x < xL(z) + 1.2 || x > xR(z) - 1.2) return false;
    const [m0, m1, m2, m3] = EI.MIX;
    if (x > m0 - 0.4 && x < m2 + 0.4 && z > m1 - 0.4 && z < m3 + 0.6) return false;
    return true;
  };
  /** seat runs of a row of radius r: [sec, th0, th1] between the aisles (angles from the axis, + towards SE) */
  const rowRuns = (r) => {
    const out = [],
      dth = 0.1 / r;
    let cur = null;
    for (let th = -1.0; th <= 1.0; th += dth) {
      const x = CX + r * Math.sin(th),
        z = CZ - r * Math.cos(th);
      const aisle = AIS.some((a) => Math.abs(th - a) * r < 0.78); // 1.56 m aisles (capsule-walkable between the row colliders)
      const ok = !aisle && inSeat(x, z);
      if (ok && !cur) cur = [AIS.filter((a) => a < th).length, th, th];
      else if (ok) cur[2] = th;
      else if (cur) {
        out.push(cur);
        cur = null;
      }
    }
    if (cur) out.push(cur);
    return out.filter(([, a, b]) => (b - a) * r > 0.6);
  };
  const seat = (x, z, y, fx, fz) => {
    const tx = fz,
      tz = -fx,
      hw = 0.24;
    const P = (u, v, yy) => [x + tx * u + fx * v, yy, z + tz * u + fz * v];
    Q(
      'seat',
      P(-hw, -0.18, y + 0.45),
      P(hw, -0.18, y + 0.45),
      P(hw, 0.24, y + 0.45),
      P(-hw, 0.24, y + 0.45),
      [0, 1, 0],
    );
    Q(
      'seat',
      P(-hw, -0.2, y + 0.42),
      P(hw, -0.2, y + 0.42),
      P(hw, -0.25, y + 0.98),
      P(-hw, -0.25, y + 0.98),
      [fx, 0.1, fz],
    );
    Q(
      'shell',
      P(-hw, -0.28, y + 0.3),
      P(hw, -0.28, y + 0.3),
      P(hw, -0.31, y + 1.0),
      P(-hw, -0.31, y + 1.0),
      [-fx, 0, -fz],
    );
    Q(
      'seat',
      P(-hw, -0.31, y + 1.0),
      P(hw, -0.31, y + 1.0),
      P(hw, -0.25, y + 0.98),
      P(-hw, -0.25, y + 0.98),
      [0, 1, 0],
    );
  };
  const ROWS = [];
  for (let r = 24.6; CZ - r >= 12.4; r += 0.95) ROWS.push(r);
  const runsOf = [];
  for (let i = 0; i < ROWS.length; i++) {
    runsOf.push(rowRuns(ROWS[i]));
    if (i % 4 === 3) yield;
  }
  if (!dry) {
    for (let i = 0; i < ROWS.length; i++) {
      const r = ROWS[i];
      for (const [, a, b] of runsOf[i]) {
        const n = Math.floor(((b - a) * r) / 0.55) || 1,
          step = (b - a) / Math.max(1, n - 1);
        for (let k = 0; k < n; k++) {
          const th = n === 1 ? (a + b) / 2 : a + k * step,
            x = CX + r * Math.sin(th),
            z = CZ - r * Math.cos(th);
          seat(x, z, yR(z), -Math.sin(th), Math.cos(th));
        }
        // aisle step lights at both ends of the run
        for (const th of [a - 0.35 / r, b + 0.35 / r]) {
          const x = CX + r * Math.sin(th),
            z = CZ - r * Math.cos(th);
          rb('cove', x, yR(z) + 0.12, z, 0.1, 0.05, 0.1);
        }
      }
      if (i % 2 === 1) yield;
    }
  }
  // row colliders: per section, bands of four rows (the walk uses the aisles)
  {
    const SEC = 5;
    for (let i0 = 0; i0 < ROWS.length; i0 += 4) {
      if (i0) yield;
      for (let s = 0; s < SEC; s++) {
        const rs = [];
        for (let i = i0; i < Math.min(ROWS.length, i0 + 4); i++) {
          const ru = runsOf[i].filter(([sec]) => sec === s);
          if (ru.length)
            rs.push([ROWS[i], Math.min(...ru.map((q) => q[1])), Math.max(...ru.map((q) => q[2]))]);
        }
        if (!rs.length) continue;
        const [ri, ai, bi] = rs[0],
          [ro, ao, bo] = rs[rs.length - 1],
          pts = [];
        const rIn = ri - 0.5,
          rOut = ro + 0.42;
        // a side that meets an aisle runs a straight 0.58 m off the aisle line (no jog between bands, so a capsule slides
        // down the aisle); other sides (side walls, the mix position) follow the seat runs
        const ends = (r, rr, a, b) => {
          let t0 = a - 0.2 / r,
            t1 = b + 0.2 / r;
          if (s > 0 && t0 - (AIS[s - 1] + 0.58 / r) < 0.3 / r) t0 = AIS[s - 1] + 0.58 / rr;
          if (s < SEC - 1 && AIS[s] - 0.58 / r - t1 < 0.3 / r) t1 = AIS[s] - 0.58 / rr;
          return [t0, t1];
        };
        const [i0t, i1t] = ends(ri, rIn, ai, bi),
          [o0t, o1t] = ends(ro, rOut, ao, bo);
        for (let k = 0; k <= 4; k++) {
          const th = i0t + ((i1t - i0t) * k) / 4;
          pts.push([CX + rIn * Math.sin(th), CZ - rIn * Math.cos(th)]);
        }
        for (let k = 4; k >= 0; k--) {
          const th = o0t + ((o1t - o0t) * k) / 4;
          pts.push([CX + rOut * Math.sin(th), CZ - rOut * Math.cos(th)]);
        }
        const zs = pts.map((p) => p[1]);
        K.collide(pts, yR(Math.max(...zs)) - 0.2, yR(Math.min(...zs)) + 0.85, {
          noNav: true,
          noProxy: true,
          surface: 'wood',
        });
      }
    }
  }
  yield;
  // mix position: a rail round the front and sides, a console
  {
    const [m0, m1, m2, m3] = EI.MIX,
      ym = yR(m3);
    for (const [a, b] of [
      [
        [m0, m3],
        [m2, m3],
      ],
      [
        [m0, m1],
        [m0, m3],
      ],
      [
        [m2, m1],
        [m2, m3],
      ],
    ])
      K.railing(a, b, {
        y0: ym,
        h: 1.0 + yR(Math.min(a[1], b[1])) - ym,
        mat: 'bronze',
        every: 1.6,
      });
    Q(
      'carpet',
      [m0, yR(m1) + 0.01, m1],
      [m2, yR(m1) + 0.01, m1],
      [m2, ym + 0.01, m3],
      [m0, ym + 0.01, m3],
      [0, 1, 0],
    );
    const yc = yR(15.6);
    bx('panel', m0 + 1.5, yc, 15.0, m2 - 1.5, yc + 0.9, 16.0);
    Q(
      'tint',
      [m0 + 1.5, yc + 0.92, 16.0],
      [m2 - 1.5, yc + 0.92, 16.0],
      [m2 - 1.5, yc + 1.05, 15.1],
      [m0 + 1.5, yc + 1.05, 15.1],
      [0, 1, -0.3],
    );
    col(m0 + 1.5, 15.0, m2 - 1.5, 16.0, yc - 0.3, yc + 1.05);
  }
  yield;

  // ======================= balcony (set piece: no colliders) =======================
  {
    const RF = 49.4,
      zIn = (r, th) => CZ - r * Math.cos(th),
      xIn = (r, th) => CX + r * Math.sin(th);
    // angle where the arc r meets the side wall (inset d)
    const thEdge = (r, d = 0) => {
      let th = 0;
      while (th < 1.2) {
        const x = xIn(r, th),
          z = zIn(r, th);
        if (z < 7.9 || x > xR(z) - d) break;
        th += 0.002;
      }
      return th;
    };
    // fascia (dark panel, 6.6 .. 7.7) with a bronze cap and a warm cove under its lip
    const tf = thEdge(RF);
    const NS = 24;
    for (let k = 0; k < NS; k++) {
      const a = -tf + (2 * tf * k) / NS,
        b = -tf + (2 * tf * (k + 1)) / NS;
      const p = [xIn(RF, a), zIn(RF, a)],
        q = [xIn(RF, b), zIn(RF, b)],
        pb = [xIn(RF + 0.25, a), zIn(RF + 0.25, a)],
        qb = [xIn(RF + 0.25, b), zIn(RF + 0.25, b)],
        nm = [-Math.sin((a + b) / 2), Math.cos((a + b) / 2)];
      Vq('prosc', p, q, BS, 7.7, nm);
      Hq('bronze', p, q, qb, pb, 7.7, 1);
      Hq('prosc', p, q, qb, pb, BS, -1);
      Vq(
        'cove',
        [p[0] + nm[0] * 0.01, p[1] + nm[1] * 0.01],
        [q[0] + nm[0] * 0.01, q[1] + nm[1] * 0.01],
        BS + 0.04,
        BS + 0.16,
        nm,
      );
    }
    yield;
    // soffit (tan) in strips from the back wall to the fascia; concentric light coves (photo: under-balcony ceiling)
    for (let z = zh; z < zIn(RF, tf) - 1e-3; z += 0.5) {
      const z1 = Math.min(z + 0.5, zIn(RF, tf));
      const dz0 = CZ - z,
        dz1 = CZ - z1;
      if (dz1 > RF) Hq('soffit', [xL(z), z], [xR(z), z], [xR(z1), z1], [xL(z1), z1], BS, -1);
      else {
        const h0 = dz0 > RF ? 0 : Math.sqrt(RF * RF - dz0 * dz0),
          h1 = Math.sqrt(Math.max(0, RF * RF - dz1 * dz1));
        Hq('soffit', [xL(z), z], [CX - h0, z], [CX - h1, z1], [xL(z1), z1], BS, -1);
        Hq('soffit', [CX + h0, z], [xR(z), z], [xR(z1), z1], [CX + h1, z1], BS, -1);
      }
    }
    for (const rc of [51.6, 54.6, 57.6]) {
      const te = thEdge(rc, 0.4);
      const N = 20;
      for (let k = 0; k < N; k++) {
        const a = -te + (2 * te * k) / N,
          b = -te + (2 * te * (k + 1)) / N;
        if (zIn(rc, a) < zh + 0.3 || zIn(rc, b) < zh + 0.3) continue;
        Hq(
          'cove',
          [xIn(rc, a), zIn(rc, a)],
          [xIn(rc, b), zIn(rc, b)],
          [xIn(rc + 0.35, b), zIn(rc + 0.35, b)],
          [xIn(rc + 0.35, a), zIn(rc + 0.35, a)],
          BS - 0.01,
          -1,
        );
      }
    }
    if (!dry)
      for (let x = 8; x < 52; x += 5.5)
        K.lightPool(x, 18.5, 2.6, { y: yR(18.5) + 0.02, color: 0xffd8a8, intensity: 0.2 });
    yield;
    // rising rows: tread + riser bands, seats on each tier
    if (!dry) {
      for (let j = 0; j < 16; j++) {
        const r0 = RF + 0.25 + 0.95 * j,
          r1 = r0 + 0.95,
          y = 7.4 + 0.38 * j,
          te = thEdge(r1, 0.2),
          N = Math.max(8, Math.round((2 * te * r1) / 2.5));
        if (te < 0.02) continue;
        for (let k = 0; k < N; k++) {
          const a = -te + (2 * te * k) / N,
            b = -te + (2 * te * (k + 1)) / N;
          const p0 = [xIn(r0, a), zIn(r0, a)],
            q0 = [xIn(r0, b), zIn(r0, b)],
            p1 = [xIn(r1, a), zIn(r1, a)],
            q1 = [xIn(r1, b), zIn(r1, b)],
            nm = [-Math.sin((a + b) / 2), Math.cos((a + b) / 2)];
          Hq('carpet', p0, q0, q1, p1, y, 1);
          Vq('carpet', p0, q0, y - 0.38, y, nm);
        }
        const rs = r0 + 0.55,
          ns = Math.floor((2 * (te - 0.4 / rs) * rs) / 0.55);
        for (let k = 0; k < ns; k++) {
          const th = -te + 0.4 / rs + (k + 0.5) * (0.55 / rs);
          if (AIS.some((a2) => Math.abs(th - a2) * rs < 0.6)) continue;
          seat(xIn(rs, th), zIn(rs, th), y, -Math.sin(th), Math.cos(th));
        }
        if (j % 3 === 2) yield;
      }
    }
  }
  yield;

  // ======================= forestage, proscenium opening, stage =======================
  {
    const zFront = (x) => 49.3 + 1.7 * ((x - XC) / 15.8) ** 2;
    const FS = [];
    for (let x = 13.5; x <= 45.1 + 1e-6; x += 31.6 / 16) FS.push([x, zFront(x)]);
    // forestage deck, its curved dark face, the colliders
    const deck = [...FS, [45.1, ZP + 0.6], [13.5, ZP + 0.6]];
    fan('planks', deck, SY, 1);
    for (let i = 0; i + 1 < FS.length; i++) {
      const p = FS[i],
        q = FS[i + 1],
        L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      Vq('prosc', p, q, HF, SY, [(q[1] - p[1]) / L, -(q[0] - p[0]) / L]);
      Vq('bronze', p, q, SY - 0.05, SY, [(q[1] - p[1]) / L, -(q[0] - p[0]) / L]);
    }
    K.collide(deck, HF, SY, { noNav: true, surface: 'wood' });
    for (const x of [14.8, 43.8])
      K.stairs({
        x,
        z: 49.22,
        dir: 0,
        width: 1.4,
        y0: HF,
        rise: SY - HF,
        tread: 0.28,
        mat: 'planks',
        riserMat: 'black',
        stringerMat: 'prosc',
        railMat: 'bronze',
      });
    // stage deck and the black stage house (x 13.7 .. 44.9, z 54.8 .. 62)
    Hr('planks', 13.7, ZP + 0.6, 44.9, ZS, SY, 1);
    col(13.7, ZP + 0.6, 44.9, ZS, HF, SY, { noNav: true, surface: 'wood' });
    Vq('black', [13.7, ZP + 0.6], [13.7, ZS], SY, 15.0, [1, 0]);
    Vq('black', [44.9, ZP + 0.6], [44.9, ZS], SY, 15.0, [-1, 0]);
    Vq('black', [13.7, ZS], [44.9, ZS], SY, 15.0, [0, -1]);
    Vq('black', [14.2, ZP + 0.6], [44.4, ZP + 0.6], 14.4, 15.0, [0, 1]);
    Hr('black', 13.7, ZP + 0.6, 44.9, ZS, 15.0, -1);
    col(13.4, ZP + 0.6, 13.7, ZS + 0.3, SY, 7.0);
    col(44.9, ZP + 0.6, 45.2, ZS + 0.3, SY, 7.0);
    col(13.7, ZS, 44.9, ZS + 0.3, SY, 7.0);
    yield;
    // legs (black velour, pleated), a border, two lighting trusses with lamps
    if (!dry) {
      const pleat = (x0, x1, z, y0, y1) => {
        for (let x = x0, k = 0; x < x1 - 1e-6; x += 0.3, k++) {
          const xb = Math.min(x1, x + 0.3),
            za = z + (k % 2 ? 0.08 : -0.08),
            zb = z + (k % 2 ? -0.08 : 0.08);
          Vq('black', [x, za], [xb, zb], y0, y1, [0, -1]);
        }
      };
      for (const z of [56.5, 59.5]) {
        pleat(14.0, 16.4, z, SY, 13.0);
        pleat(42.2, 44.6, z, SY, 13.0);
      }
      pleat(14.0, 44.6, 55.4, 12.2, 14.4);
      for (const z of [56.0, 58.8]) {
        for (const dy of [0, 0.5]) {
          bx('bronze', 16.0, 10.0 + dy, z - 0.25, 42.6, 10.06 + dy, z - 0.19);
          bx('bronze', 16.0, 10.0 + dy, z + 0.19, 42.6, 10.06 + dy, z + 0.25);
        }
        for (let x = 16.5; x < 42.6; x += 2.2) {
          K.beam(B('bronze'), [x, 10.0, z - 0.22], [x + 1.1, 10.5, z + 0.22], 0.03);
          rb('black', x, 9.75, z, 0.3, 0.4, 0.3);
          disc('light', x, z, 9.54, 0.11, 6);
        }
      }
      for (const x of [16.0, 42.6])
        for (const z of [56.0, 58.8]) K.beam(B('black'), [x, 10.5, z], [x, 15.0, z], 0.02);
    }
    yield;
    // band set-up: chairs + music stands on four arcs facing the podium at the front
    if (!dry) {
      const FRM = 'black',
        cxB = XC,
        czB = 56.0;
      for (const [r, n] of [
        [2.4, 6],
        [3.5, 9],
        [4.6, 12],
        [5.7, 15],
      ]) {
        yield;
        for (let i = 0; i < n; i++) {
          const th = (-70 + (140 * i) / (n - 1)) * D2R,
            x = cxB + r * Math.sin(th),
            z = czB + r * Math.cos(th),
            yaw = th;
          const cs = Math.cos(yaw),
            sn = Math.sin(yaw),
            P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
          let p = P(0, 0);
          rb(FRM, p[0], SY + 0.45, p[1], 0.44, 0.05, 0.42, yaw);
          p = P(0, 0.2);
          rb(FRM, p[0], SY + 0.72, p[1], 0.44, 0.42, 0.04, yaw);
          for (const v of [-0.18, 0.18]) {
            p = P(0, v);
            rb(FRM, p[0], SY + 0.22, p[1], 0.4, 0.44, 0.03, yaw);
          }
          const sx = x - Math.sin(th) * 0.55,
            sz = z - Math.cos(th) * 0.55;
          K.beam(B(FRM), [sx, SY, sz], [sx, SY + 1.05, sz], 0.025);
          rb(FRM, sx, SY + 1.12, sz, 0.48, 0.34, 0.02, yaw);
        }
      }
      yield;
      bx('wood', cxB - 0.5, SY, czB - 1.2, cxB + 0.5, SY + 0.2, czB - 0.2);
      rb(FRM, cxB, SY + 1.25, czB - 0.45, 0.5, 0.3, 0.03, 0);
      K.lightPool(cxB, 58.0, 7.0, {
        y: SY + 0.012,
        color: 0xffe6c8,
        intensity: 0.32,
        sx: 1.6,
        sz: 0.7,
      });
      K.lightPool(cxB, 52.0, 6.0, {
        y: SY + 0.014,
        color: 0x4a6cff,
        intensity: 0.26,
        sx: 2.2,
        sz: 0.4,
      });
      K.lightPool(cxB, 49.6, 7.0, {
        y: HF + 0.012,
        color: 0x3a5cff,
        intensity: 0.2,
        sx: 2.6,
        sz: 0.4,
      });
      // stage-light beams: additive tapered crossed quads from the trusses down onto the stage and out over the front rows
      const BM = B('beamB');
      const ray = (t, e, w0, w1) => {
        const d = sub(e, t),
          L = Math.hypot(...d),
          u = d.map((q) => q / L);
        for (const sd of [
          [0, 1, 0],
          [1, 0, 0],
        ]) {
          let s = crs(u, sd);
          const sl = Math.hypot(...s) || 1;
          s = s.map((q) => q / sl);
          const a = [t[0] - s[0] * w0, t[1] - s[1] * w0, t[2] - s[2] * w0],
            b = [t[0] + s[0] * w0, t[1] + s[1] * w0, t[2] + s[2] * w0];
          const c = [e[0] + s[0] * w1, e[1] + s[1] * w1, e[2] + s[2] * w1],
            dd = [e[0] - s[0] * w1, e[1] - s[1] * w1, e[2] - s[2] * w1];
          BM.q(a, b, c, dd, 1, 1, [
            [0, 1],
            [1, 1],
            [1, 0],
            [0, 0],
          ]);
        }
      };
      for (const [tx, ex] of [
        [18.7, 24],
        [23.1, 20],
        [27.5, 33],
        [31.9, 26],
        [36.3, 39],
        [40.7, 35],
      ])
        ray([tx, 9.5, 56.0], [ex, SY + 0.1, 57.5], 0.12, 1.3);
      for (const [tx, ex, ez] of [
        [20.9, 16, 44],
        [29.7, 29.3, 42],
        [38.5, 43, 44],
      ])
        ray([tx, 9.5, 56.0], [ex, HF + 1.5, ez], 0.12, 1.8);
    }
  }
  yield;

  // ======================= lights (8) + nav =======================
  if (dry) {
    K.light(17.0, 2.7, 4.0, { intensity: 10, distance: 15, color: WARM });
    K.light(41.5, 2.7, 4.0, { intensity: 10, distance: 15, color: WARM });
    K.light(20.3, 6.2, -3.6, { intensity: 10, distance: 12, color: WARM });
    K.light(38.1, 6.2, -3.6, { intensity: 10, distance: 12, color: WARM });
    K.light(XC, 5.8, 3.0, { intensity: 14, distance: 24, color: WARM });
    K.light(XC, 13.5, 28, { intensity: 10, distance: 42, color: 0xb8c4ff });
    K.light(XC, 10.5, 58, { intensity: 30, distance: 22, color: 0xffd8b0 });
    K.light(XC, 9.5, 47, { intensity: 70, distance: 22, color: 0x2f50ff }); // blue wash on the proscenium and the forestage
    const nw = (ax, az, bx2, bz, w) => {
      const a = K.toW(ax, az),
        b = K.toW(bx2, bz);
      K.navOpen.push([a[0], a[1], b[0], b[1], w]);
    };
    nw(AX, -12, AX, 3.5, 3); // porch -> vestibule -> GH01
    nw(G.x0 + 1, 4, G.x1 - 1, 4, 4); // GH01
    for (const [hx0, hx1] of EI.HALLS) {
      const xc = (hx0 + hx1) / 2;
      for (const x of [hx0 + 0.7, hx1 - 0.7]) nw(x, 3, x, -5.8, 1.3); // side flights to the half landing
      nw(hx0 + 0.7, -5.8, hx1 - 0.7, -5.8, 2); // the half landing
      nw(xc, -5.8, xc, 3.5, 5); // central flight -> upper landing -> 1H01
    }
    nw(U.x0 + 1, 4.2, U.x1 - 1, 4.2, 4); // 1H01
    nw(AX, -6.0, AX, 2, 4); // bridge bay
    for (const x of EI.PASS) nw(x, 4.2, x, 11.6, 1.8); // passages
    nw(4.5, 11.4, 54.1, 11.4, 1.5); // rear cross aisle
    for (const a of AIS)
      nw(
        CX + 26 * Math.sin(a),
        CZ - 26 * Math.cos(a),
        CX + 60 * Math.sin(a),
        CZ - 60 * Math.cos(a),
        1.2,
      );
    for (const s of [1, -1])
      for (let i = 0; i + 1 < SIDE.length - 2; i++) {
        const a = s > 0 ? SIDE[i] : mir(SIDE[i]),
          b = s > 0 ? SIDE[i + 1] : mir(SIDE[i + 1]);
        nw(a[0] + s * 0.7, a[1], b[0] + s * 0.7, b[1], 1.1); // side aisles
      }
    nw(10.5, 48.9, 48.1, 48.9, 1.5); // front cross aisle
    for (const x of [14.8, 43.8]) nw(x, 48.6, x, 51.4, 1.4); // forestage stairs
    K.navDisc(XC, 58.0, 6);
  }
}
