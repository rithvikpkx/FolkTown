// Stanley Coulter Hall interior (alt/academic-core, plan-based hero interior, 2026-12-07): the walk-in ground floor behind
//   stanley-coulter.js's south portal, laid out from the official floor plans (internal reference, not committed; no plan room
//   names, numbers or areas here). No interior photographs were found: finishes are inferred (a renovated 1917 building that
//   now houses College of Liberal Arts departments: terrazzo, cream plaster, oak doors, lay-in ceilings).
//   - Entry: the portal's glass doors stand open into an airlock vestibule (limestone wainscot, terrazzo with a border, a
//     walk-off mat, a bronze plaque); a bronze storefront screen with open glass doors; a six-step stair up to floor 1.
//   - Floor 1: the south-leg corridor (east to the east-leg smoke doors, west to the end doors), the west-leg corridor north
//     along the west wing, and two classrooms on the west wall (tables in rows facing a whiteboard and a projection screen;
//     the windows are the west face's openings, each with a daylight panel).
//   Closed doors on the corridors are drawn on the walls (the rooms behind them stay solid shell).
// Frame: world x/z (origin [0, 0], yaw 0); kit y 0 = the vestibule floor (world SCI.FL, the top of the portal steps), floor 1
//   at kit SCI.U. Colliders eager (dry kit), meshes lazy (meshOnly kit built in slices; interior.warm draws the canvases and
//   makes the materials first). The hollow rooms are cut out of stanley-coulter.js's shell from SCI.HOLLOW.
// References: reference/hifi-v2/interiors/stanley-coulter/layout-spec.md (element tags plan / map / inferred), poses.json.
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  DoubleSide,
  MeshStandardMaterial,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
} from 'three';
import { currentTod } from '../../env/sky.js';
import { createInterior, runPlan } from './interior-kit.js';

// ---------------------------------------------------------------- frame and layout (world x/z, kit-local y)
const PI = Math.PI;
const R4 = (x0, z0, x1, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const FL = 1.19,
  U = 1.06,
  CC = 4.11,
  RC = 4.31; // vestibule floor (world), floor 1, corridor / vestibule ceiling, classroom ceiling (kit)
const PC = -25.95; // portal axis
// vestibule + stair hall (D), the portal doorway (E), the inner screen, the stair
const DX0 = -28.26,
  DX1 = -23.65,
  DZ0 = 100.52,
  VZ1 = 108.1,
  SZI = 104.64,
  ST0 = 103.3,
  ST1 = 101.5,
  ODZ = 108.14;
// south-leg corridor (C), west-leg corridor, classrooms (A north, B south), the partitions
const CX0 = -47.5,
  CX1 = -4.67,
  CZ0 = 97.42,
  CZ1 = DZ0;
const LX0 = CX0,
  LX1 = -45.43,
  LZ0 = 73.93,
  LZ1 = CZ0;
const RX0 = -53.95,
  RX1 = -47.7,
  PX = -47.6,
  AZ1 = 83.29,
  BZ0 = 83.49,
  BZ1 = 91.04,
  ABZ = 83.39;
const WY0 = 1.81,
  WY1 = 4.21,
  XD = -54.15; // classroom windows (the west face's F1 openings, kit y), daylight panel plane
const AIR = 0.5; // render.js volumetric air in the camera boxes

/** plan constants for stanley-coulter.js (world): levels, the hollow rooms cut out of the shell (ceil: world y of the ceiling) */
export const SCI = {
  FL,
  U,
  CC,
  RC,
  PC,
  VZ1,
  HOLLOW: [
    { r: [RX0, LZ0, LX1, BZ1], ceil: FL + RC }, // classrooms + west leg
    { r: [LX0, BZ1, LX1, LZ1], ceil: FL + CC }, // west leg (south part)
    { r: [CX0, CZ0, CX1, CZ1], ceil: FL + CC }, // south-leg corridor
    { r: [DX0, DZ0, DX1, VZ1], ceil: FL + CC }, // vestibule + stair hall
    { r: [PC - 0.95, VZ1, PC + 0.95, 108.5], ceil: 4.45, door: true }, // the doorway through the south wall
  ],
};

// ---------------------------------------------------------------- canvas textures (drawn once per page; warm draws them ahead)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => {
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  t.colorSpace = SRGBColorSpace;
  return t;
};
function rng(s) {
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
function terrazzoTex() {
  // 1.2 m: warm grey terrazzo, mixed marble chips, a brass divider strip on a 1.2 m grid (inferred)
  const r = rng(17),
    c = cv(512, 512),
    g = c.getContext('2d');
  g.fillStyle = '#cfc6b4';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const p = r(),
      s = 1 + r() * (p < 0.08 ? 5 : 2.6);
    g.fillStyle =
      p < 0.3
        ? 'rgba(246,242,232,.85)'
        : p < 0.55
          ? 'rgba(150,142,128,.7)'
          : p < 0.7
            ? 'rgba(72,68,62,.75)'
            : p < 0.85
              ? 'rgba(196,170,132,.7)'
              : 'rgba(170,120,96,.55)';
    g.fillRect(r() * 512, r() * 512, s, s * (0.6 + r() * 0.8));
  }
  g.fillStyle = '#a8894e';
  g.fillRect(0, 0, 512, 2);
  g.fillRect(0, 0, 2, 512);
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function acousticTex() {
  // 1.2 m: 2 x 2 lay-in fissured acoustic tiles (0.6 m) in a white tee grid
  const r = rng(61),
    c = cv(256, 256),
    g = c.getContext('2d');
  g.fillStyle = '#efede7';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1300; i++) {
    g.fillStyle = r() < 0.6 ? 'rgba(120,114,104,.18)' : 'rgba(255,255,255,.35)';
    g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1);
  }
  g.fillStyle = '#d4d1ca';
  for (const k of [0, 128]) {
    g.fillRect(k, 0, 3, 256);
    g.fillRect(0, k, 256, 3);
  }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function carpetTex() {
  // 1 m: blue-grey classroom carpet tile, a faint 0.5 m seam and fleck
  const r = rng(29),
    c = cv(256, 256),
    g = c.getContext('2d');
  g.fillStyle = '#3d4553';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) {
    const p = r();
    g.fillStyle =
      p < 0.45 ? 'rgba(18,20,28,.3)' : p < 0.9 ? 'rgba(120,130,150,.18)' : 'rgba(170,150,100,.18)';
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1);
  }
  g.fillStyle = 'rgba(10,12,16,.35)';
  for (const k of [0, 128]) {
    g.fillRect(k, 0, 1.5, 256);
    g.fillRect(0, k, 256, 1.5);
  }
  return tex(c, 1, 1);
}
function oakTex() {
  // 1.2 m: vertical-grain red oak veneer (doors, rails, lectern), 0.6 m flitches
  const r = rng(31),
    c = cv(256, 256),
    g = c.getContext('2d');
  for (let i = 0; i < 2; i++) {
    const v = 0.93 + r() * 0.1;
    g.fillStyle = `rgb(${(182 * v) | 0},${(132 * v) | 0},${(86 * v) | 0})`;
    g.fillRect(i * 128, 0, 128, 256);
    for (let k = 0; k < 110; k++) {
      g.fillStyle = r() < 0.6 ? 'rgba(110,64,30,.18)' : 'rgba(236,196,150,.12)';
      g.fillRect(i * 128 + r() * 128, 0, 0.6 + r() * 1.8, 256);
    }
    for (let k = 0; k < 40; k++) {
      g.fillStyle = 'rgba(90,50,24,.2)';
      g.fillRect(i * 128 + r() * 128, r() * 256, 1, 4 + r() * 10);
    } // ray flecks
  }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
// atlas 1024 x 512: EXIT, a door plate (illegible), the entrance plaque, a cork board, the whiteboard, the projected slide
const AW = 1024,
  AH = 512,
  auv = (x0, y0, x1, y1) => {
    const u0 = (x0 + 1) / AW,
      u1 = (x1 - 1) / AW,
      v1 = 1 - (y0 + 1) / AH,
      v0 = 1 - (y1 - 1) / AH;
    return [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];
  };
const UV = {
  exit: auv(0, 0, 128, 48),
  plate: auv(0, 48, 128, 112),
  plaque: auv(128, 0, 512, 192),
  cork: auv(512, 0, 896, 192),
  wb: auv(0, 192, 512, 397),
  slide: auv(512, 192, 1024, 480),
  view: auv(896, 0, 1024, 192),
};
function atlasTex() {
  const c = cv(AW, AH),
    g = c.getContext('2d'),
    r = rng(5),
    SS = 'Georgia, "Times New Roman", serif',
    FT = 'Helvetica, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // EXIT (red letters on a dark face)
  g.fillStyle = '#0d0d0d';
  g.fillRect(0, 0, 128, 48);
  g.fillStyle = '#f0382c';
  g.font = `bold 34px ${FT}`;
  g.fillText('EXIT', 64, 26);
  // door plate: dark grey, two blank white bars, a braille row (illegible on purpose)
  g.fillStyle = '#3b3e42';
  g.fillRect(0, 48, 128, 64);
  g.fillStyle = '#e8e8e4';
  g.fillRect(14, 60, 70, 8);
  g.fillRect(14, 76, 48, 6);
  g.fillStyle = '#9a9ea2';
  for (let i = 0; i < 9; i++)
    if (r() < 0.7) {
      g.beginPath();
      g.arc(18 + i * 9, 98, 2, 0, 2 * PI);
      g.fill();
    }
  // entrance plaque: cast bronze, raised border, the building's public name and year
  const pg = g.createLinearGradient(128, 0, 512, 192);
  pg.addColorStop(0, '#7a6038');
  pg.addColorStop(1, '#4e3b22');
  g.fillStyle = pg;
  g.fillRect(128, 0, 384, 192);
  g.strokeStyle = '#c9a866';
  g.lineWidth = 5;
  g.strokeRect(138, 10, 364, 172);
  g.lineWidth = 1.5;
  g.strokeRect(148, 20, 344, 152);
  g.fillStyle = '#e2c98c';
  g.font = `bold 34px ${SS}`;
  g.fillText('STANLEY COULTER', 320, 62);
  g.fillText('HALL', 320, 100);
  g.font = `bold 24px ${SS}`;
  g.fillText('1917', 320, 134);
  g.fillStyle = 'rgba(226,201,140,.55)';
  for (let i = 0; i < 2; i++) g.fillRect(230 + i * 20, 152 + i * 8, 180 - i * 40, 3);
  // cork board with pinned notices
  g.fillStyle = '#5c4026';
  g.fillRect(512, 0, 384, 192);
  g.fillStyle = '#b48a5a';
  g.fillRect(520, 8, 368, 176);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = 'rgba(90,60,30,.25)';
    g.fillRect(520 + r() * 368, 8 + r() * 176, 2, 2);
  }
  for (let i = 0; i < 9; i++) {
    const x = 532 + (i % 5) * 70 + r() * 10,
      y = 20 + Math.floor(i / 5) * 84 + r() * 10,
      w = 48 + r() * 14,
      h = 60 + r() * 12;
    g.fillStyle = ['#f4f2ea', '#f3e27a', '#cfe3f4', '#f4c8c8', '#ffffff'][i % 5];
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(40,40,40,.55)';
    for (let k = 0; k < 5; k++) g.fillRect(x + 5, y + 10 + k * 9, w - 10 - r() * 12, 2);
    g.fillStyle = '#c0281e';
    g.beginPath();
    g.arc(x + w / 2, y + 4, 3, 0, 2 * PI);
    g.fill();
  }
  // whiteboard: faint ghosting, marker notes from a writing class (no department names)
  g.fillStyle = '#f7f8f6';
  g.fillRect(0, 192, 512, 205);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(120,130,150,${0.02 + r() * 0.04})`;
    g.fillRect(r() * 512, 192 + r() * 205, 30 + r() * 120, 6 + r() * 20);
  }
  g.textAlign = 'left';
  g.fillStyle = '#1d3f8a';
  g.font = `bold 24px ${FT}`;
  g.fillText('Close reading: what does it DO?', 22, 222);
  g.fillStyle = '#222';
  g.font = `19px ${FT}`;
  [
    '1. image   2. tone   3. the turn',
    'claim -> reasons -> evidence',
    'peer review: swap drafts Thu',
  ].forEach((t, i) => {
    g.fillText(t, 34, 262 + i * 34);
  });
  g.strokeStyle = '#b8282a';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(410, 300, 70, 34, 0, 0, 2 * PI);
  g.stroke();
  g.fillStyle = '#b8282a';
  g.font = `bold 20px ${FT}`;
  g.textAlign = 'center';
  g.fillText('THESIS', 410, 301);
  // projected slide
  g.fillStyle = '#f4f4f0';
  g.fillRect(512, 192, 512, 288);
  g.fillStyle = '#1d2f4e';
  g.fillRect(512, 192, 512, 50);
  g.fillStyle = '#f4f4f0';
  g.font = `bold 26px ${FT}`;
  g.fillText('Discussion: Week 9', 768, 218);
  g.fillStyle = '#333';
  g.textAlign = 'left';
  g.font = `21px ${FT}`;
  [
    '\u2022  Context: who is speaking?',
    '\u2022  The argument in one sentence',
    '\u2022  Two quotes as evidence',
    '\u2022  Questions for Thursday',
  ].forEach((t, i) => {
    g.fillText(t, 548, 280 + i * 40);
  });
  g.fillStyle = '#cfb991';
  g.fillRect(512, 466, 512, 14);
  g.textAlign = 'center';
  // the view out of the west classroom windows (an emissive map on the `day` panes): sky, the elms of the lawn,
  // a brick building through the trunks, grass and a walk. Soft and a little hazy, read through the glass.
  const vx = 896,
    vw = 128;
  g.save();
  g.beginPath();
  g.rect(vx, 0, vw, 192);
  g.clip();
  const sky = g.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#9fbedb');
  sky.addColorStop(1, '#e4ecf0');
  g.fillStyle = sky;
  g.fillRect(vx, 0, vw, 120);
  g.fillStyle = '#9a6a58';
  g.fillRect(vx, 92, vw, 40); // far brick
  g.fillStyle = '#d8d0bc';
  g.fillRect(vx, 90, vw, 4); // its cornice
  g.fillStyle = 'rgba(60,64,70,.55)';
  for (let x = vx + 6; x < vx + vw; x += 18) g.fillRect(x, 100, 8, 12);
  for (let i = 0; i < 70; i++) {
    const x = vx + r() * vw,
      y = 18 + r() * 90,
      s = 8 + r() * 18,
      k = r();
    g.fillStyle = `rgba(${(78 + k * 50) | 0},${(112 + k * 50) | 0},${(60 + k * 26) | 0},0.85)`;
    g.beginPath();
    g.arc(x, y, s, 0, 2 * PI);
    g.fill();
  }
  g.fillStyle = '#3e3328';
  for (const x of [vx + 22, vx + 70, vx + 108]) g.fillRect(x, 96, 4 + r() * 2, 46); // trunks
  const lawn = g.createLinearGradient(0, 132, 0, 192);
  lawn.addColorStop(0, '#7f9a56');
  lawn.addColorStop(1, '#5d7a3c');
  g.fillStyle = lawn;
  g.fillRect(vx, 132, vw, 60);
  g.fillStyle = '#c9c2b2';
  g.beginPath();
  g.moveTo(vx, 150);
  g.lineTo(vx + vw, 140);
  g.lineTo(vx + vw, 152);
  g.lineTo(vx, 166);
  g.fill(); // walk
  g.fillStyle = 'rgba(226,234,238,.28)';
  g.fillRect(vx, 0, vw, 192); // haze, and the glass
  g.restore();
  const t = tex(c);
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}
const TEXF = {
  terrazzo: terrazzoTex,
  acoustic: acousticTex,
  carpet: carpetTex,
  oak: oakTex,
  at: atlasTex,
};
const TEXC = {},
  tx = (k) => (TEXC[k] ??= TEXF[k]());
// The interior meshes take no sun shadow (streaks), so the sun lit every face turned to it through the shell: the east-
// facing walls read orange-tan by day. These materials take the sun as a flat fill instead (each face lit as if from
// its own normal, at a fraction), so they still follow the time of day but no orientation stands out; the troffers and
// env are unchanged. One keyed program per parameter set (lampLit chains on top). Floors face up: they keep the sun.
const SUNLESS = new Set([
  'wall',
  'trim',
  'steel',
  'dark',
  'fabric',
  'stone',
  'bronze',
  'white',
  'wood',
  'sign',
]);
const DIRINFO = 'getDirectionalLightInfo( directionalLight, directLight );';
function noSun(m) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      ShaderChunk.lights_fragment_begin.replace(
        DIRINFO,
        `${DIRINFO}\n\t\tdirectLight.direction = geometryNormal; directLight.color *= 0.35;`,
      ),
    );
  };
  m.customProgramCacheKey = () => 'scSunFill';
}
/** materials, keyed for the kit (only called in build() or its warm-up) */
function materials() {
  const std = (color, rough = 0.85, metal = 0, o = {}) =>
    new MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: DoubleSide, ...o });
  const glow = (color, map, k = 1) =>
    std(0x000000, 0.9, 0, { emissive: color, emissiveIntensity: k, emissiveMap: map || null });
  const at = tx('at');
  const glass = new MeshStandardMaterial({
    color: 0xd6e4ea,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: DoubleSide,
  });
  glass.userData.clearGlass = true;
  const M = {
    // the walls and ceiling hold their own cream: a weak interior env (cool sky light) and a small warm self-lift,
    // raised at night by todPump so the corridor AO (render.js fades it on lit pixels) no longer blots the corners
    wall: std(0xe9dfca, 0.9, 0, {
      envMapIntensity: 0.15,
      emissive: 0xece2cc,
      emissiveIntensity: 0.12,
    }),
    trim: std(0xd3c8b2, 0.7),
    floor: std(0xffffff, 0.3, 0, { map: tx('terrazzo') }),
    ceiling: std(0xffffff, 0.95, 0, {
      map: tx('acoustic'),
      envMapIntensity: 0.3,
      emissive: 0xffffff,
      emissiveMap: tx('acoustic'),
      emissiveIntensity: 0.08,
    }),
    wood: std(0xffffff, 0.55, 0, { map: tx('oak') }),
    steel: std(0xb4b8bc, 0.3, 0.75),
    dark: std(0x2c2b2a, 0.6),
    fabric: std(0x2b3546, 0.9),
    glass,
    light: glow(0xfff4e0, null, 1.7),
    carpet: std(0xffffff, 1, 0, { map: tx('carpet') }),
    stone: std(0xe4d9c1, 0.6),
    bronze: std(0x3d3226, 0.45, 0.4),
    white: std(0xf3f2ee, 0.5),
    day: std(0x707478, 0.3, 0, {
      map: at,
      emissive: 0xf4f6f8,
      emissiveIntensity: 1.25,
      emissiveMap: at,
    }),
    sign: std(0xffffff, 0.5, 0, { map: at }),
    screens: glow(0xffffff, at, 1.0),
  };
  M.screens.color.set(0x111111);
  M.screens.map = at;
  for (const [k, m] of Object.entries(M)) {
    m.name = `sc_${k}`;
    if (k !== 'glass' && k !== 'light' && k !== 'day') m.userData.interior = true;
    if (SUNLESS.has(k)) noSun(m);
  }
  return M;
}
/** the classroom window panels follow the time of day */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod();
    if (t === last) return;
    last = t;
    M.day.emissive.set(
      t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : t === 'overcast' ? 0xdfe4e8 : 0xf4f6f8,
    );
    M.day.emissiveIntensity =
      t === 'night' ? 0.05 : t === 'sunset' ? 0.9 : t === 'overcast' ? 1.0 : 1.25;
    M.wall.emissiveIntensity = t === 'night' ? 0.34 : 0.12;
    M.ceiling.emissiveIntensity = t === 'night' ? 0.3 : 0.08;
  };
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function* plan(K) {
  const B = (k) => K.buf(k),
    p3 = (p, y) => [p[0], y, p[1]];
  const qn = (Bk, a, b, c, d, n, uvs) => {
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs);
    else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
  };
  const bx = (k, x0, y0, z0, x1, y1, z1) =>
    K.box(
      typeof k === 'string' ? B(k) : k,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      (z0 + z1) / 2,
      Math.abs(x1 - x0),
      Math.abs(y1 - y0),
      Math.abs(z1 - z0),
    );
  const solid = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(R4(x0, z0, x1, z1), y0, y1, op);
  const sbx = (k, x0, y0, z0, x1, y1, z1, op) => {
    bx(k, x0, y0, z0, x1, y1, z1);
    solid(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y0, y1, op);
  };
  // horizontal quad (uv metres), vertical quad a -> b ([x, z]) facing n (uv metres along the wall)
  const hq = (k, x0, z0, x1, z1, y, down = false) =>
    qn(
      B(k),
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
      [0, down ? -1 : 1, 0],
      [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
    );
  const vq = (k, a, b, y0, y1, n, ua = 0) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    qn(B(k), p3(a, y0), p3(b, y0), p3(b, y1), p3(a, y1), n, [
      [ua, y0],
      [ua + L, y0],
      [ua + L, y1],
      [ua, y1],
    ]);
  };
  // wall a -> b, y0..y1, facing n, with holes [u0, u1, h0, h1] (u in metres from a)
  const wallH = (k, a, b, y0, y1, n, holes = []) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / L,
      uz = (b[1] - a[1]) / L,
      P = (u) => [a[0] + ux * u, a[1] + uz * u];
    const Us = [
      ...new Set([0, L, ...holes.flatMap((h) => [Math.max(0, h[0]), Math.min(L, h[1])])]),
    ].sort((p, q) => p - q);
    const Y = [
      ...new Set([y0, y1, ...holes.flatMap((h) => [Math.max(y0, h[2]), Math.min(y1, h[3])])]),
    ].sort((p, q) => p - q);
    for (let j = 0; j + 1 < Y.length; j++)
      for (let i = 0; i + 1 < Us.length; i++) {
        if (Us[i + 1] - Us[i] < 1e-4 || Y[j + 1] - Y[j] < 1e-4) continue;
        const cu = (Us[i] + Us[i + 1]) / 2,
          cy = (Y[j] + Y[j + 1]) / 2;
        if (holes.some((h) => cu > h[0] && cu < h[1] && cy > h[2] && cy < h[3])) continue;
        vq(k, P(Us[i]), P(Us[i + 1]), Y[j], Y[j + 1], n, Us[i]);
      }
  };
  // upright panel centred at x, z facing (nx, nz), width w, y0..y1, atlas uvs BL BR TR TL as seen from the front
  const pnl = (k, x, z, nx, nz, w, y0, y1, uvs) => {
    const rx = (nz * w) / 2,
      rz = (-nx * w) / 2;
    qn(
      B(k),
      [x - rx, y0, z - rz],
      [x + rx, y0, z + rz],
      [x + rx, y1, z + rz],
      [x - rx, y1, z - rz],
      [nx, 0, nz],
      uvs,
    );
  };
  const L = (x, y, z, i, d, c = 0xfff1dc) =>
    K.light(x, y, z, { intensity: i, distance: d, color: c });
  // a wall line: axis 'z' = a wall face at z = f running along x (t = x); axis 'x' = a face at x = f running along z (t = z);
  //   s = the facing sign; o = the offset out of the face (metres)
  const line = (axis, f, s) => ({
    P: (t, o) => (axis === 'z' ? [t, f + s * o] : [f + s * o, t]),
    n: axis === 'z' ? [0, 0, s] : [s, 0, 0],
  });
  const bxL = (k, Ln, t0, t1, o0, o1, y0, y1) => {
    const a = Ln.P(t0, o0),
      b = Ln.P(t1, o1);
    bx(k, a[0], y0, a[1], b[0], y1, b[1]);
  };
  const face = (k, Ln, t0, t1, y0, y1) => vq(k, Ln.P(t0, 0), Ln.P(t1, 0), y0, y1, Ln.n, t0);
  /** dark rubber base from t0 to t1, broken at the door spans */
  const base = (Ln, t0, t1, y0, gaps = []) => {
    let t = t0;
    for (const [a, b] of gaps.map(([a, b]) => [a - 0.07, b + 0.07]).sort((p, q) => p[0] - q[0])) {
      if (a > t) bxL('dark', Ln, t, Math.min(a, t1), 0, 0.012, y0, y0 + 0.1);
      t = Math.max(t, b);
    }
    if (t < t1 - 1e-3) bxL('dark', Ln, t, t1, 0, 0.012, y0, y0 + 0.1);
  };
  /** a closed door drawn on a wall face: bronze hollow-metal frame, oak leaf (or a pair), vision panel, lever, an illegible plate */
  const door = (Ln, t0, t1, y0, o = {}) => {
    const h = o.h ?? 2.2,
      tm = (t0 + t1) / 2;
    bxL('bronze', Ln, t0 - 0.06, t1 + 0.06, 0, 0.02, y0, y0 + h + 0.06);
    for (const [a, b] of o.dbl
      ? [
          [t0, tm - 0.004],
          [tm + 0.004, t1],
        ]
      : [[t0, t1]]) {
      bxL('wood', Ln, a, b, 0.02, 0.06, y0, y0 + h);
      const latch = o.dbl ? (a === t0 ? b : a) : b,
        inw = latch === b ? -1 : 1;
      if (o.vision !== false)
        bxL('dark', Ln, latch + inw * 0.34, latch + inw * 0.2, 0.06, 0.064, y0 + 1.15, y0 + 1.95);
      bxL('steel', Ln, latch + inw * 0.17, latch + inw * 0.06, 0.06, 0.1, y0 + 0.97, y0 + 1.03);
    }
    if (o.plate) {
      const p = Ln.P(o.plate > 0 ? t1 + 0.28 : t0 - 0.28, 0.012);
      pnl('sign', p[0], p[1], Ln.n[0], Ln.n[2], 0.2, y0 + 1.4, y0 + 1.5, UV.plate);
    }
  };
  /** a corridor wall face t0..t1 (y0..y1) with closed doors [[t0, t1, opts]], its base and (optional) cork boards [t] */
  const run = (Ln, t0, t1, y0, y1, doors = [], corks = []) => {
    face('wall', Ln, t0, t1, y0, y1);
    base(
      Ln,
      t0,
      t1,
      y0,
      doors.map((d) => [d[0], d[1]]),
    );
    for (const [a, b, o = {}] of doors) door(Ln, a, b, y0, { plate: 1, ...o });
    for (const t of corks) {
      bxL('wood', Ln, t - 0.64, t + 0.64, 0, 0.025, y0 + 1.06, y0 + 1.74);
      const p = Ln.P(t, 0.027);
      pnl('sign', p[0], p[1], Ln.n[0], Ln.n[2], 1.2, y0 + 1.1, y0 + 1.7, UV.cork);
    }
  };
  const exitSign = (Ln, t, y) => {
    const p = Ln.P(t, 0.04);
    bxL('white', Ln, t - 0.2, t + 0.2, 0, 0.035, y - 0.02, y + 0.17);
    pnl('screens', p[0], p[1], Ln.n[0], Ln.n[2], 0.36, y, y + 0.15, UV.exit);
  };
  const troffer = (x, z, y, alongX) =>
    alongX
      ? hq('light', x - 0.6, z - 0.3, x + 0.6, z + 0.3, y - 0.012, true)
      : hq('light', x - 0.3, z - 0.6, x + 0.3, z + 0.6, y - 0.012, true);

  yield; // the build's synchronous part stays empty
  // ================================================================ floors (each slab is solid down to the ground)
  K.slab({ x0: DX0, z0: ST0, x1: DX1, z1: VZ1 }, 0, { thick: FL }); // vestibule + stair hall
  K.slab({ x0: DX0, z0: DZ0, x1: DX1, z1: ST1 }, U, { thick: U + FL }); // stair landing
  K.slab({ x0: CX0, z0: CZ0, x1: CX1, z1: CZ1 }, U, { thick: U + FL }); // south-leg corridor
  K.slab({ x0: LX0, z0: LZ0, x1: LX1, z1: LZ1 }, U, { thick: U + FL }); // west-leg corridor
  K.slab({ x0: RX0, z0: LZ0, x1: LX0, z1: BZ1 }, U, {
    thick: U + FL,
    mat: 'carpet',
    surface: 'carpet',
  }); // classrooms

  yield;
  // ================================================================ vestibule: the portal doors, the airlock, the inner screen
  {
    const W = line('x', DX0, 1),
      E = line('x', DX1, -1),
      S = line('z', VZ1, -1);
    // south wall with the portal doorway (PC +- 0.95, kit 0..3.26), stone reveals through the wall, the open glass doors
    wallH(
      'wall',
      [DX0, VZ1],
      [DX1, VZ1],
      0,
      CC,
      [0, 0, -1],
      [[PC - 0.95 - DX0, PC + 0.95 - DX0, 0, 3.26]],
    );
    vq('stone', [PC - 0.95, VZ1], [PC - 0.95, 108.5], 0, 3.26, [1, 0, 0]);
    vq('stone', [PC + 0.95, VZ1], [PC + 0.95, 108.5], 0, 3.26, [-1, 0, 0]);
    hq('stone', PC - 0.95, VZ1, PC + 0.95, 108.5, 3.26, true);
    K.doubleGlassDoors([PC - 0.95, ODZ], [PC + 0.95, ODZ], {
      y1: 2.31,
      thick: 0.1,
      frameMat: 'steel',
    }); // leaves stand open into the airlock
    qn(
      B('glass'),
      [PC - 0.95, 2.31, ODZ],
      [PC + 0.95, 2.31, ODZ],
      [PC + 0.95, 3.26, ODZ],
      [PC - 0.95, 3.26, ODZ],
      [0, 0, -1],
    ); // fanlight (the arch frames it outside)
    bx('steel', PC - 0.95, 2.27, ODZ - 0.04, PC + 0.95, 2.35, ODZ + 0.03);
    solid(PC - 0.95, 107.18, PC - 0.7, VZ1 - 0.01, 0, 2.3);
    solid(PC + 0.7, 107.18, PC + 0.95, VZ1 - 0.01, 0, 2.3); // the swung leaves
    // side walls (vestibule + stair hall, kit 0..CC), limestone wainscot in the airlock, the plaque
    face('wall', W, DZ0, VZ1, 0, CC);
    face('wall', E, DZ0, VZ1, 0, CC);
    for (const Ln of [W, E]) {
      bxL('stone', Ln, SZI + 0.07, VZ1, 0, 0.025, 0, 1.1);
      bxL('stone', Ln, SZI + 0.07, VZ1, 0, 0.045, 1.1, 1.16);
      base(Ln, ST0, SZI - 0.07, 0);
      base(Ln, DZ0, ST1, U);
    }
    for (const [a, b] of [
      [DX0, PC - 0.95],
      [PC + 0.95, DX1],
    ]) {
      bxL('stone', S, a, b, 0, 0.025, 0, 1.1);
      bxL('stone', S, a, b, 0, 0.045, 1.1, 1.16);
    }
    {
      const p = W.P(106.4, 0.03);
      bx('bronze', DX0, 1.32, 105.97, DX0 + 0.025, 1.78, 106.83);
      pnl('sign', p[0], p[1], 1, 0, 0.8, 1.35, 1.75, UV.plaque);
    }
    // terrazzo border band and the walk-off mat
    for (const [x0, z0, x1, z1] of [
      [DX0 + 0.3, SZI + 0.25, DX0 + 0.45, VZ1 - 0.3],
      [DX1 - 0.45, SZI + 0.25, DX1 - 0.3, VZ1 - 0.3],
      [DX0 + 0.45, SZI + 0.25, DX1 - 0.45, SZI + 0.4],
    ])
      hq('dark', x0, z0, x1, z1, 0.004);
    hq('dark', PC - 1.0, 105.05, PC + 1.0, 107.95, 0.007);
    // the inner screen: bronze storefront, an open glass door pair, sidelights, a transom line, plaster over it
    const sf = { mat: 'bronze', revealMat: 'bronze', frameMat: 'bronze', thick: 0.12 },
      a = [DX0 + 0.01, SZI],
      b = [DX1 - 0.01, SZI];
    K.wallWithOpenings(a, b, {
      ...sf,
      y1: 2.45,
      doors: [{ u0: 1.25, u1: 3.35, y1: 2.4 }],
      windows: [
        { u0: 0.36, u1: 1.2, y0: 0.1, y1: 2.4 },
        { u0: 3.4, u1: 4.23, y0: 0.1, y1: 2.4 },
      ],
    });
    K.wallWithOpenings(a, b, {
      ...sf,
      y0: 2.45,
      y1: 3.3,
      windows: [{ u0: 0.36, u1: 4.23, y0: 2.5, y1: 3.25 }],
    });
    K.wallWithOpenings(a, b, { y0: 3.3, y1: CC, thick: 0.3 });
    K.doubleGlassDoors([-24.9, SZI], [-27.0, SZI], { y1: 2.4, thick: 0.12, frameMat: 'bronze' }); // leaves swung south (egress) into the airlock
    solid(-27.0, SZI + 0.07, -26.72, 105.68, 0, 2.39);
    solid(-25.18, SZI + 0.07, -24.9, 105.68, 0, 2.39);
    exitSign(line('z', SZI - 0.15, -1), PC, 3.4);
    hq('ceiling', DX0, DZ0, DX1, VZ1, CC, true);
    for (const z of [105.6, 107.2]) troffer(PC, z, CC, true);
    L(PC, 3.75, 106.4, 8, 10);
    K.lightPool(PC, 106.4, 2.6, { y: 0.008, intensity: 0.2, sx: 1.2 });
  }

  yield;
  // ================================================================ stair hall: the stair up to floor 1, rails, the landing
  {
    K.stairs({
      x: (DX0 + DX1) / 2,
      z: ST0,
      dir: PI,
      width: DX1 - DX0 - 0.06,
      y0: 0,
      rise: U,
      tread: 0.3,
      rails: false,
      mat: 'stone',
      riserMat: 'stone',
      stringerMat: 'wall',
      surface: 'stone',
    });
    const SB = B('steel');
    // centre handrail (posts, a sloped rail with level ends) + its collider; wall rails on brackets both sides
    for (const [z, y] of [
      [103.45, 0],
      [102.4, 0.53],
      [101.35, U],
    ])
      K.beam(SB, [PC, y, z], [PC, y + 0.95, z], 0.05);
    const rail = (x) => {
      K.beam(SB, [x, 0.95, 103.6], [x, 0.95 + 0.177, 103.15], 0.045);
      K.beam(SB, [x, 0.95 + 0.177, 103.15], [x, U + 0.95, 101.65], 0.045);
      K.beam(SB, [x, U + 0.95, 101.65], [x, U + 0.95, 101.2], 0.045);
    };
    rail(PC);
    solid(PC - 0.03, 101.3, PC + 0.03, 103.5, 0, U + 1.0, { noNav: true });
    for (const [x, s] of [
      [DX0, 1],
      [DX1, -1],
    ]) {
      rail(x + s * 0.07);
      for (const z of [103.4, 102.4, 101.4])
        bx(
          'steel',
          x,
          0.85 + (103.3 - Math.min(103.3, Math.max(101.5, z))) * (U / 1.8),
          z - 0.02,
          x + s * 0.07,
          0.9 + (103.3 - Math.min(103.3, Math.max(101.5, z))) * (U / 1.8),
          z + 0.02,
        );
    }
    // floor 1 opens onto the landing under a bulkhead
    bx('wall', DX0, U + 2.6, DZ0, DX1, CC, DZ0 + 0.3);
    L(PC, 3.8, 102.3, 9, 12);
    for (const z of [102.4]) troffer(PC, z, CC, true);
    K.lightPool(PC, 104.0, 2.2, { y: 0.008, intensity: 0.16, sx: 1.4 });
    K.interior({ x0: DX0, z0: DZ0, x1: DX1, z1: VZ1 }, 0, CC, { fog: AIR });
  }

  yield;
  // ================================================================ south-leg corridor (floor 1)
  {
    const y0 = U,
      N = line('z', CZ0, 1),
      S = line('z', CZ1, -1),
      W = line('x', CX0, 1),
      E = line('x', CX1, -1);
    run(
      N,
      LX1,
      CX1,
      y0,
      CC,
      [
        [-41.66, -40.61],
        [-37.84, -36.78],
        [-34.72, -33.67],
        [-31.17, -30.11],
        [-29.44, -28.38],
        [-20.58, -19.53],
        [-6.96, -4.95, { dbl: true, plate: 0 }],
      ],
      [-44.25, -18.15],
    );
    // service window with a closed roller shutter (top of the stair sightline)
    bxL('bronze', N, -27.06, -25.19, 0, 0.03, y0 + 0.9, y0 + 2.16);
    bxL('steel', N, -27.0, -25.25, 0.03, 0.05, y0 + 0.96, y0 + 2.1);
    for (let k = 0; k < 6; k++)
      bxL('trim', N, -27.0, -25.25, 0.05, 0.056, y0 + 1.1 + k * 0.17, y0 + 1.115 + k * 0.17);
    sbx('wood', -27.1, y0 + 0.88, CZ0, -25.15, y0 + 0.93, CZ0 + 0.3);
    run(
      S,
      CX0,
      DX0,
      y0,
      CC,
      [
        [-46.82, -45.16, { dbl: true, plate: 0 }],
        [-41.28, -40.22],
        [-30.88, -29.82],
      ],
      [-38.0],
    );
    run(
      S,
      DX1,
      CX1,
      y0,
      CC,
      [
        [-20.86, -19.8],
        [-9.29, -8.24],
      ],
      [-14.4],
    );
    // bottle filler by the stair head
    sbx('steel', -22.6, y0 + 0.45, CZ1 - 0.28, -21.9, y0 + 1.75, CZ1);
    bx('dark', -22.5, y0 + 0.95, CZ1 - 0.285, -22.0, y0 + 1.45, CZ1 - 0.28);
    // end doors: west (double between sidelights) and east (double), EXIT signs
    run(W, BZ1, CZ1, y0, CC, [
      [92.08, 93.1],
      [98.14, 99.78, { dbl: true, plate: 0 }],
    ]);
    for (const [a, b] of [
      [97.72, 98.02],
      [99.9, 100.2],
    ]) {
      bxL('bronze', W, a - 0.04, b + 0.04, 0, 0.02, y0, y0 + 2.26);
      bxL('dark', W, a, b, 0.02, 0.03, y0 + 0.1, y0 + 2.2);
    }
    exitSign(W, 98.96, y0 + 2.42);
    run(E, CZ0, CZ1, y0, CC, [[98.15, 99.8, { dbl: true, plate: 0 }]]);
    exitSign(E, 98.97, y0 + 2.42);
    // terrazzo border bands, acoustic ceiling with troffers
    hq('dark', LX1 + 0.3, CZ0 + 0.3, CX1 - 0.3, CZ0 + 0.45, y0 + 0.004);
    hq('dark', CX0 + 0.3, CZ1 - 0.45, CX1 - 0.3, CZ1 - 0.3, y0 + 0.004);
    hq('ceiling', CX0, CZ0, CX1, CZ1, CC, true);
    for (let x = CX0 + 1.3; x < CX1 - 0.5; x += 2.4) troffer(x, (CZ0 + CZ1) / 2, CC, false);
    for (const x of [-40.0, -16.5, -7.5]) L(x, 3.8, (CZ0 + CZ1) / 2, 9, 12);
    for (let x = CX0 + 2.5; x < CX1; x += 4.8)
      K.lightPool(x, (CZ0 + CZ1) / 2, 2.2, { y: y0 + 0.008, intensity: 0.13, sz: 0.8 });
    K.interior({ x0: CX0, z0: CZ0, x1: CX1, z1: CZ1 }, y0, CC, { fog: AIR });
  }

  yield;
  // ================================================================ west-leg corridor (floor 1) and the classroom partition
  {
    const y0 = U,
      E = line('x', LX1, -1),
      W = line('x', LX0, 1),
      N = line('z', LZ0, 1);
    run(
      E,
      LZ0,
      LZ1,
      y0,
      CC,
      [
        [76.94, 77.97],
        [79.33, 80.36],
        [82.46, 83.49],
        [85.6, 86.63],
        [89.82, 90.84, { plate: -1 }],
        [91.26, 92.3],
      ],
      [94.6],
    );
    run(N, LX0, LX1, y0, CC, [[-47.2, -45.73, { dbl: true, plate: 0 }]]);
    exitSign(N, -46.47, y0 + 2.42);
    // the partition: two open classroom doors (oak leaves folded back inside the rooms), bronze casings, plates
    const DA = [74.71, 75.73],
      DB = [83.56, 84.59];
    K.wallWithOpenings([PX, LZ0 + 0.01], [PX, BZ1 - 0.01], {
      y0,
      y1: RC,
      thick: 0.2,
      doors: [DA, DB].map(([a, b]) => ({ u0: a - LZ0 - 0.01, u1: b - LZ0 - 0.01, y1: y0 + 2.2 })),
    });
    base(W, LZ0, BZ1, y0, [DA, DB]);
    for (const [a, b] of [DA, DB]) {
      for (const Ln of [W, line('x', RX1, -1)]) {
        bxL('bronze', Ln, a - 0.07, a, 0, 0.02, y0, y0 + 2.27);
        bxL('bronze', Ln, b, b + 0.07, 0, 0.02, y0, y0 + 2.27);
        bxL('bronze', Ln, a, b, 0, 0.02, y0 + 2.2, y0 + 2.27);
      }
      vq('wood', [RX1 - 0.03, b + 0.03], [RX1 - 0.03, b + 0.98], y0, y0 + 2.15, [-1, 0, 0]);
      const p = W.P(b + 0.28, 0.012);
      pnl('sign', p[0], p[1], 1, 0, 0.2, y0 + 1.4, y0 + 1.5, UV.plate);
    }
    hq('dark', LX0 + 0.25, LZ0 + 0.3, LX0 + 0.4, CZ0 + 0.3, y0 + 0.004);
    hq('dark', LX1 - 0.4, LZ0 + 0.3, LX1 - 0.25, CZ0 + 0.3, y0 + 0.004);
    hq('ceiling', LX0, LZ0, LX1, LZ1, CC, true);
    for (let z = LZ0 + 1.3; z < LZ1 - 0.5; z += 2.4) troffer((LX0 + LX1) / 2, z, CC, true);
    L((LX0 + LX1) / 2, 3.8, 85.5, 9, 12);
    for (let z = LZ0 + 2.5; z < LZ1; z += 4.8)
      K.lightPool((LX0 + LX1) / 2, z, 1.8, { y: y0 + 0.008, intensity: 0.13, sx: 0.7 });
    K.interior({ x0: LX0, z0: LZ0, x1: LX1, z1: LZ1 }, y0, CC, { fog: AIR });
  }

  yield;
  // ================================================================ classrooms: walls, windows (daylight panels), partition
  {
    const y0 = U;
    K.wallWithOpenings([RX0 + 0.01, ABZ], [RX1 - 0.01, ABZ], { y0, y1: RC, thick: 0.2 });
    const wins = [
      [75.86, 77.86],
      [79.17, 81.17],
      [85.79, 87.79],
      [89.15, 90.95],
    ];
    wallH(
      'wall',
      [RX0, LZ0],
      [RX0, BZ1],
      y0,
      RC,
      [1, 0, 0],
      wins.map(([a, b]) => [a - LZ0, b - LZ0, WY0, WY1]),
    );
    vq('wall', [RX0, LZ0], [RX1, LZ0], y0, RC, [0, 0, 1]);
    vq('wall', [RX0, BZ1], [RX1, BZ1], y0, RC, [0, 0, -1]);
    const [[vu0, vv0], [vu1], , [, vv1]] = UV.view;
    wins.forEach(([z0, z1], i) => {
      // the view (a slice of the atlas, a different one per window) behind clear glass in a dark aluminium frame
      const s0 = vu0 + (vu1 - vu0) * 0.12 * i,
        s1 = s0 + (vu1 - vu0) * 0.64;
      qn(
        B('day'),
        [XD, WY0, z0],
        [XD, WY0, z1],
        [XD, WY1, z1],
        [XD, WY1, z0],
        [1, 0, 0],
        [
          [s0, vv0],
          [s1, vv0],
          [s1, vv1],
          [s0, vv1],
        ],
      );
      qn(
        B('glass'),
        [XD + 0.04, WY0, z0],
        [XD + 0.04, WY0, z1],
        [XD + 0.04, WY1, z1],
        [XD + 0.04, WY1, z0],
        [1, 0, 0],
      );
      const F = 0.05;
      bx('dark', XD, WY0, z0, XD + 0.06, WY1, z0 + F);
      bx('dark', XD, WY0, z1 - F, XD + 0.06, WY1, z1);
      bx('dark', XD, WY1 - F, z0, XD + 0.06, WY1, z1);
      bx('dark', XD, WY0, z0, XD + 0.06, WY0 + F, z1);
      if (z1 - z0 > 1.9)
        bx('dark', XD, WY0, (z0 + z1) / 2 - 0.025, XD + 0.06, WY1, (z0 + z1) / 2 + 0.025);
      const yt = WY0 + 0.62 * (WY1 - WY0);
      bx('dark', XD, yt - 0.03, z0, XD + 0.06, yt + 0.03, z1); // meeting rail
      vq('wall', [XD, z0], [RX0, z0], WY0, WY1, [0, 0, 1]);
      vq('wall', [XD, z1], [RX0, z1], WY0, WY1, [0, 0, -1]);
      hq('wall', XD, z0, RX0, z1, WY1, true);
      bx('stone', XD, WY0 - 0.04, z0 - 0.05, RX0 + 0.06, WY0, z1 + 0.05);
      vq('white', [XD + 0.08, z0 + 0.02], [XD + 0.08, z1 - 0.02], WY1 - 0.5, WY1 - 0.02, [1, 0, 0]); // roller shade part-way down
    });
    for (const [z0, z1] of [
      [LZ0, AZ1],
      [BZ0, BZ1],
    ]) {
      const Wf = line('x', RX0, 1),
        Ef = line('x', RX1, -1);
      base(Wf, z0, z1, y0);
      base(line('z', z0, 1), RX0, RX1, y0);
      base(line('z', z1, -1), RX0, RX1, y0);
      base(
        Ef,
        z0,
        z1,
        y0,
        [
          [74.71, 75.73],
          [83.56, 84.59],
        ].filter(([a]) => a > z0 && a < z1),
      );
    }
  }

  yield;
  // ================================================================ classrooms: front wall, furniture, ceiling, lights
  const desk = (x, z) => {
    const y0 = U,
      h = 0.74;
    bx('white', x - 0.6, y0 + h - 0.03, z - 0.25, x + 0.6, y0 + h, z + 0.25);
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      bx(
        'steel',
        x + u * 0.55 - 0.02,
        y0,
        z + v * 0.2 - 0.02,
        x + u * 0.55 + 0.02,
        y0 + h - 0.03,
        z + v * 0.2 + 0.02,
      );
    solid(x - 0.6, z - 0.25, x + 0.6, z + 0.25, y0, y0 + h + 0.02, { surface: 'wood' });
    for (const u of [-0.3, 0.3]) {
      // chairs on the south side facing the front (north)
      const cx = x + u,
        cz = z + 0.6,
        sh = 0.45;
      bx('fabric', cx - 0.23, y0 + sh - 0.03, cz - 0.22, cx + 0.23, y0 + sh + 0.03, cz + 0.22);
      bx('fabric', cx - 0.23, y0 + sh + 0.08, cz + 0.17, cx + 0.23, y0 + sh + 0.55, cz + 0.22);
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        bx(
          'steel',
          cx + a * 0.2 - 0.0125,
          y0,
          cz + b * 0.19 - 0.0125,
          cx + a * 0.2 + 0.0125,
          y0 + sh - 0.03,
          cz + b * 0.19 + 0.0125,
        );
    }
  };
  for (const [z0, z1, rows] of [
    [LZ0, AZ1, [77.0, 78.5, 80.0, 81.5]],
    [BZ0, BZ1, [86.4, 88.0, 89.6]],
  ]) {
    const y0 = U,
      F = line('z', z0, 1);
    // front: whiteboard + tray, a projection screen with its case, a lectern; a ceiling projector
    bxL('white', F, -53.55, -50.45, 0, 0.02, y0 + 0.86, y0 + 2.14);
    {
      const p = F.P(-52.0, 0.022);
      pnl('sign', p[0], p[1], 0, 1, 3.0, y0 + 0.9, y0 + 2.1, UV.wb);
    }
    bxL('white', F, -53.4, -50.6, 0, 0.07, y0 + 0.84, y0 + 0.87);
    bxL('dark', F, -50.15, -47.95, 0.02, 0.14, y0 + 3.2, y0 + 3.32);
    {
      const p = F.P(-49.05, 0.08);
      pnl('screens', p[0], p[1], 0, 1, 2.1, y0 + 1.42, y0 + 3.2, UV.slide);
    }
    sbx('wood', -53.45, y0, z0 + 0.85, -52.85, y0 + 1.05, z0 + 1.4);
    bx('wood', -53.5, y0 + 1.05, z0 + 0.8, -52.8, y0 + 1.09, z0 + 1.45);
    bx('white', -49.35, RC - 0.36, z0 + 4.2, -48.75, RC - 0.22, z0 + 4.6);
    bx('steel', -49.07, RC - 0.22, z0 + 4.38, -49.03, RC, z0 + 4.42);
    for (const z of rows) {
      for (const x of [-52.9, -51.5, -50.1]) desk(x, z);
      yield;
    }
    hq('ceiling', RX0, z0, RX1, z1, RC, true);
    for (const x of [-52.3, -49.4])
      for (let z = z0 + 1.3; z < z1 - 0.5; z += 2.4) troffer(x, z, RC, false);
    const zc = (z0 + z1) / 2;
    L(-50.8, 3.95, zc, 10, 12);
    for (const z of [zc - 2.2, zc + 2.2])
      K.lightPool(-50.8, z, 2.6, { y: y0 + 0.008, intensity: 0.13, sx: 1.2 });
    K.interior({ x0: RX0, z0, x1: RX1, z1 }, y0, RC, { fog: AIR });
  }
}

// ---------------------------------------------------------------- module hook (stanley-coulter.js)
/** route lines for the nav bake (world [x0, z0, x1, z1, width]); the doors in kit walls add their own */
const ROUTES = [
  [PC, 108.3, PC, 101.0, 1.6],
  [-47.0, 98.97, -5.2, 98.97, 2.0],
  [-46.47, 97.0, -46.47, 74.5, 1.6],
];
/**
 * The walk-in ground floor: colliders (world), interiorBoxes, navOpen and light descriptors now (dry kit), meshes and materials in
 * interior.build() (sliced, a single build per page), canvases and materials made ahead in interior.warm.
 */
export function stanleyCoulterInterior() {
  const o = { baseY: FL, origin: [0, 0], yaw: 0, name: 'stanley-coulter-interior' };
  const Dk = createInterior({ ...o, dry: true });
  runPlan(plan(Dk));
  const { solids, boxes, interiorBoxes, lights, navOpen } = Dk.finish();
  let warmM = null,
    building = null,
    pump = null;
  return {
    update: () => {
      if (pump) pump();
    },
    solids,
    boxes,
    interiorBoxes,
    lights,
    navOpen: [...navOpen, ...ROUTES],
    interior: {
      anchor: [-36, 95],
      radius: 120,
      show: 40,
      see: 120,
      entrances: [[PC, 108.3, FL + 1.5]],
      warm: [
        ...Object.keys(TEXF).map((k) => () => tx(k)),
        () => {
          warmM ??= materials();
        },
      ],
      // one build only (re-entry mid-build or a retry gets the same promise); the plan runs ~2 ms a frame
      build: () =>
        (building ??= (async () => {
          const M = warmM ?? materials(),
            K = createInterior({ ...o, materials: M, meshOnly: true });
          warmM = null;
          pump = todPump(M);
          pump();
          await runPlan(plan(K), 2);
          const { tris } = K.finish();
          K.group.userData.tris = tris;
          K.group.traverse((m) => {
            if (m.isMesh) m.castShadow = m.receiveShadow = false;
          }); // interior: no sun-shadow streaks
          return { group: K.group };
        })()),
    },
  };
}
