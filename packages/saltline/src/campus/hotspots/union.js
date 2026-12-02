// Purdue Memorial Union + Union Club Hotel (OSM "Purdue Student Union" way/117146490 + "Union Club Hotel" way/117146483), generated in code at true Bell-Tower-local position
//   (PMU x 196..296, z 197..312; Union Club x 266..310, z 153..264). Hotspot contract: export async function build(G, zone) -> { id: 'union', group, solids, update(t), setRoofAlbedo }.
// Facts used: OSM footprints (FP, CLUB); Google 3D-tiles DSM heights (PMU wall line ~9 m, slate skirt to a flat plateau at 13.2 m, entrance tower flat top ~19 m, west pavilion ~15 m,
//   interior light wells at 3.5 m, east service court roofs at 3-8.5 m; Union Club north block eave ~16 m / flat top 18.4 m, stair tower 21.4 m, wings eave ~10.4 / top 13.1 m,
//   low east link ~5-6.6 m, porte-cochere apex ~8 m); Google top-down orthophoto (roof materials: light membrane plateau, dark membrane north strip, slate slopes, PURDUE hedge);
//   photos in reference/hifi/union/ (tour-PMU, Wikimedia Commons DD02 tower / DD33 Union Club / Herzog 2016 / Amerique) for the tower frontispiece, banding, lamps and the porte-cochere.
// Form: red-brick Collegiate Gothic; slate hip skirt round a light flat membrane roof; limestone-framed windows, gabled dormers. South entrance tower: plain brick shaft and,
//   in its top third, stone bands, pilaster strips with pendant drops, carved panels and a central gablet; a limestone frontispiece (Tudor-arch doors, fluted band, statue piers,
//   5-light window, carved band, big arched window) with long steps, stone pedestals and 3-globe iron lamps, and the PURDUE hedge. Union Club: 5-storey L-shaped north block with a
//   slate mansard, 3-storey slate-hipped wings, porte-cochere on Grant St with "THE UNION CLUB" lettering and three flags.
// Textures (public/campus/hotspots/union/): brick-pmu.jpg + limestone-buff.jpg baked by tools/g2-union-bake.py; north-wing.jpg (far LOD) rectified from Street View by tools/union-rectify.py; slate procedural; hedge = campus/walk/leaves (CC0).
// LOD: near (windows, dormers, stone detail, props) / far (> FAR m: one textured quad per wall); roofs, tower and porte-cochere masses always drawn.
import { BoxGeometry, CanvasTexture, Color, ConeGeometry, IcosahedronGeometry, MeshBasicMaterial, CylinderGeometry, DoubleSide, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Path, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Shape, ShapeGeometry, SphereGeometry, TextureLoader, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bucket, cap, offset, ring } from '../facades.js';

const BASE = import.meta.env.BASE_URL + 'campus/hotspots/union/';
const FAR = 230, EAVE = 8.2, RIDGE = 13.2, DEP = 5.2, OH = 0.4, SLOPE = (RIDGE - EAVE + 0.3) / (DEP + OH);
// OSM outline (merged), local metres x east / z south of the Bell Tower
const FP = [[289.1, 298.3], [292.1, 298.3], [292.1, 297.7], [295.2, 297.7], [295.2, 296.6], [296.5, 296.6], [296.5, 271.3], [291.7, 271.3], [291.7, 267.2], [287.1, 267.2], [287.1, 263.8], [270.9, 263.8], [270.9, 276.3], [255.1, 276.3], [255.1, 273.4], [257.8, 273.3], [257.8, 257.8], [253.6, 257.9], [253.5, 244.9], [258.2, 244.9], [258.2, 220.5], [253.1, 220.5], [253.1, 202.2], [215.5, 202.2], [215.5, 197.0], [210.0, 197.0], [210.0, 202.8], [200.6, 202.8], [200.6, 211.3], [201.5, 211.3], [201.6, 230.4], [200.6, 230.4], [200.6, 234.5], [199.5, 234.5], [199.5, 237.1], [196.5, 237.1], [196.5, 243.4], [199.3, 243.4], [199.3, 246.2], [201.3, 246.2], [201.4, 253.7], [199.4, 255.3], [199.4, 257.9], [201.4, 259.3], [201.4, 281.9], [196.9, 281.9], [196.9, 287.1], [201.0, 287.1], [201.0, 301.7], [247.3, 301.5], [247.3, 305.1], [254.6, 305.1], [254.6, 301.8], [258.2, 301.8], [258.2, 296.5], [276.0, 296.5], [276.0, 298.9], [273.7, 298.9], [273.7, 301.2], [280.3, 302.1], [280.3, 301.3], [283.4, 301.3], [283.4, 298.3]];
// Union Club Hotel (OSM way/117146483) without the porte-cochere bay (a drive-through, solid only at its piers)
const CLUB = [[287.1, 263.8], [296.3, 263.8], [296.3, 246.0], [287.9, 246.0], [287.8, 231.4], [297.0, 231.4], [297.0, 230.4], [298.5, 229.0], [298.4, 226.8], [296.8, 225.5], [296.7, 195.4], [293.3, 195.4], [293.3, 192.9], [289.9, 192.9], [289.9, 189.4], [281.8, 189.4], [281.7, 168.4], [298.6, 168.3], [298.6, 165.7], [301.1, 165.7], [301.1, 155.5], [298.4, 155.5], [298.4, 153.0], [272.7, 153.1], [272.7, 157.0], [265.8, 157.1], [266.0, 193.4], [270.7, 193.4], [270.7, 195.7], [280.5, 195.7], [280.6, 227.5], [274.4, 227.5], [274.4, 230.1], [270.8, 230.1], [270.9, 263.8]];
// simplified main body (walls + slate skirt + plateau); the east side steps in where the DSM shows the service courts (8.4 m roof x 247.5..258, 3.4 m roof x 246.5..258)
const MAIN = [[201.2, 202.2], [253.1, 202.2], [253.1, 220.5], [247.5, 220.5], [247.5, 244.9], [253.1, 244.9], [253.1, 258.5], [246.5, 258.5], [246.5, 276.3], [270.9, 276.3], [270.9, 263.8], [287.1, 263.8], [287.1, 271.3], [296.5, 271.3], [296.5, 297], [201.2, 297]];
// courtyard cut into the plateau west of centre (DSM: light wells at 3.5 m, a slate slope falling west from 13.2 at x 230 to ~10.3 at x 224.5)
const COURT = { x0: 216.5, z0: 220, x1: 230, z1: 251 };
// bays: x0 z0 x1 z1 height, omit = outward normal of the face that touches the main body, roof: flat | tower | pav (pavilion with parapet)
const BAYS = [
  { id: 'north-bay', x0: 210, z0: 197, x1: 215.5, z1: 202.2, h: 8.2, omit: [0, 1] },
  { id: 'east-court-roof', x0: 247.5, z0: 220.5, x1: 258.2, z1: 244.9, h: 8.4, omit: [-1, 0] },
  { id: 'east-court-low', x0: 246.5, z0: 258.5, x1: 257.8, z1: 276.3, h: 3.4, omit: [-1, 0], omit2: [0, 1], style: 'pavilion' },
  { id: 'west-pavilion', x0: 196.5, z0: 234, x1: 210.5, z1: 246.5, h: 14.8, omit: null, style: 'pavilion' },
  { id: 'west-bay', x0: 196.9, z0: 281.9, x1: 201.2, z1: 287.1, h: 6.2, omit: [1, 0] },
  { id: 'front-low', x0: 201.2, z0: 297, x1: 226.5, z1: 301.6, h: 3.6, omit: [0, -1], rows: 'porch', walls: 'stone', balustrade: true }, // photo 07: limestone porch, glazed doors, balustrade
  { id: 'front-high', x0: 226.5, z0: 297, x1: 243.8, z1: 301.6, h: 7.6, omit: [0, -1], rows: 'tallArch', stoneBase: 1.55 },
  { id: 'tower', x0: 243.8, z0: 286, x1: 258, z1: 301.5, h: 21.5, omit: null, style: 'tower' },
  { id: 'se-bay-2', x0: 273.7, z0: 296.5, x1: 283.4, z1: 301.4, h: 4.6, omit: [0, -1] },
];
const TOWER = { x0: 243.8, z0: 286, x1: 258, z1: 301.5, yt: 21.5 }, TBELTS = [16.25, 17.45, 18.65, 19.85];
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tx = (c) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
const tri = (B, a, b, c, col) => B.q(a, b, c, c, col); // triangle through the quad path so coloured buckets get vertex colours
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function slateTexture() { // 2 m x 2 m: 10 courses of 0.2 m, slates ~0.3 m wide, purple-grey (2009 sunlit roof patch mean 97,88,95), per-slate and per-band variation; repeat 0.5 puts it on metre uvs
  const c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#23252b'; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 10; r++) { const band = (rnd() - 0.5) * 14; for (let k = -1; k < 7; k++) {
    const q = rnd(), x = k * 76.8 - (r % 2 ? 38 : 0) + (rnd() - 0.5) * 3, v = 80 + q * 34 + band, w = rnd() < 0.12 ? 1.1 : rnd() < 0.1 ? 0.88 : 1;
    // alt/dorms-north: blue-grey Vermont-style slate (photos 07/08 and the 2023 aerial read medium blue-grey, not purple)
    g.fillStyle = `rgb(${v * 0.9 * w | 0},${v * 0.96 * w | 0},${(v * 1.05 + rnd() * 6) * w | 0})`; g.fillRect(x + 1.5, r * 51.2 + 1, 73, 47);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 1.5, r * 51.2 + 41, 73, 7);
  } }
  const t = tx(c); t.repeat.set(0.5, 0.5); return t;
}
function farTexture() { // one bay x one storey of brick wall with a stone-framed window
  const w = 96, h = 150, c = cv(w, h), g = c.getContext('2d'); g.fillStyle = '#8a4b3d'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(60,25,18,.2)' : 'rgba(210,130,100,.15)'; g.fillRect(rnd() * w, rnd() * h, 6, 2); }
  g.fillStyle = '#d9cfb4'; g.fillRect(14, 30, 68, 96); g.fillStyle = '#566676'; g.fillRect(19, 35, 58, 86); g.fillStyle = '#d9cfb4'; g.fillRect(46, 35, 4, 86); g.fillRect(19, 76, 58, 4);
  return tx(c);
}
function membraneTexture(base, lo, hi, seam = 0.06, step = 16) { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? lo : hi},.12)`; g.fillRect(rnd() * 128, rnd() * 128, 5 + rnd() * 18, 3 + rnd() * 10); } for (let x = 0; x < 128; x += step) { g.fillStyle = `rgba(0,0,0,${seam})`; g.fillRect(x, 0, 2, 128); } return tx(c); }
function paverTexture() { // 2 m x 2 m of red clay pavers (0.2 x 0.1 m, running bond, sand joints): the SW terrace and the north court (photos 07 / 08)
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#9c8a72'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 20; r++) for (let k = -1; k < 11; k++) { const v = 0.82 + rnd() * 0.3, x = k * 25.6 + (r % 2 ? 12.8 : 0); g.fillStyle = `rgb(${150 * v | 0},${72 * v | 0},${56 * v | 0})`; g.fillRect(x + 1, r * 12.8 + 1, 23.6, 10.8); }
  for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(40,20,15,.12)' : 'rgba(220,190,160,.08)'; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 6, 2 + rnd() * 4); }
  return tx(c);
}
function herringTexture() { // 2 m x 2 m of 90-degree herringbone clay pavers (0.2 x 0.1 m): the north court drive (photo 08); H [0,2a]x[0,a] + V [0,a]x[a,3a] on the lattice (a,a),(2a,-2a)
  const c = cv(256, 256), g = c.getContext('2d'), a = 12.8; g.fillStyle = '#a49078'; g.fillRect(0, 0, 256, 256);
  const brick = (x, y, w, h) => { const v = 0.8 + rnd() * 0.32; g.fillStyle = `rgb(${168 * v | 0},${86 * v | 0},${62 * v | 0})`; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) g.fillRect(x + dx + 1, y + dy + 1, w - 2, h - 2); };
  for (let m = -30; m <= 30; m++) for (let n = -12; n <= 12; n++) { const ox = (m + 2 * n) * a, oy = (m - 2 * n) * a; if (ox < -3 * a || ox > 256 || oy < -3 * a || oy > 256) continue; brick(ox, oy, 2 * a, a); brick(ox, oy + a, a, 2 * a); }
  for (let i = 0; i < 300; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(40,20,15,.12)' : 'rgba(220,190,160,.08)'; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 6, 2 + rnd() * 4); }
  return tx(c);
}
function mulchTexture() { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = '#3d2a1e'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { const v = rnd(); g.fillStyle = v < 0.4 ? 'rgba(20,12,8,.5)' : v < 0.8 ? 'rgba(110,72,44,.45)' : 'rgba(150,110,70,.35)'; g.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 4, 1 + rnd() * 2); } return tx(c); }
function lettersTexture() { // "THE UNION CLUB" in raised dark-bronze capitals on the porte-cochere band (DD33)
  const c = cv(1024, 96), g = c.getContext('2d'); g.clearRect(0, 0, 1024, 96); g.font = 'bold 66px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(20,14,10,.55)'; g.fillText('THE  UNION  CLUB', 515, 52); g.fillStyle = '#3b3128'; g.fillText('THE  UNION  CLUB', 512, 49);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
function flagsTexture() { // atlas of three 256x160 flags: United States, Purdue (gold field, black P motif), Indiana (blue, gold torch and stars)
  const c = cv(256, 480), g = c.getContext('2d');
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f4f4' : '#b22234'; g.fillRect(0, i * 160 / 13, 256, 160 / 13 + 1); }
  g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 104, 86); g.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) g.fillRect(6 + k * 17 + (r % 2 ? 8 : 0), 5 + r * 9, 3, 3);
  g.fillStyle = '#c28e0e'; g.fillRect(0, 160, 256, 160); g.fillStyle = '#111'; g.fillRect(0, 160, 256, 26); g.fillRect(0, 294, 256, 26); g.font = 'bold 120px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 128, 244);
  g.fillStyle = '#002f87'; g.fillRect(0, 320, 256, 160); g.fillStyle = '#d4a017'; g.fillRect(122, 380, 12, 60); g.beginPath(); g.moveTo(128, 350); g.lineTo(138, 378); g.lineTo(118, 378); g.fill();
  for (let k = 0; k < 13; k++) { const a = Math.PI * (1.05 + k * 0.9 / 12); g.fillRect(128 + Math.cos(a) * 70 - 3, 405 + Math.sin(a) * 60 - 3, 6, 6); } g.fillRect(125, 343, 6, 6);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const load = (m, file, tint, base = BASE) => new TextureLoader().load(base + file, (t) => { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.colorSpace = SRGBColorSpace; m.map = t; m.color.set(tint && base !== BASE ? tint : 0xffffff); m.needsUpdate = true; }, undefined, () => m.color.set(tint));
  const brick = std({ color: 0x8c4c3c, roughness: 0.93, vertexColors: true }), stone = std({ color: 0xcdbfa2, roughness: 0.82 });
  load(brick, 'brick-pmu.jpg', 0x8c4c3c); load(stone, 'limestone-buff.jpg', 0xcdbfa2); // tools/g2-union-bake.py: dark brown-red brick, grey mortar; smooth buff limestone
  const far = std({ map: farTexture(), roughness: 0.9 }); load(far, 'north-wing.jpg', 0xffffff); // far LOD: the measured, rectified north wing
  const hedge = std({ color: 0x5f8a45, roughness: 0.95 }); load(hedge, 'leaves-albedo.jpg', 0x6f9a50, import.meta.env.BASE_URL + 'campus/walk/');
  return {
    brick, stone, far, hedge, slate: std({ map: slateTexture(), roughness: 0.7 }), slatec: std({ map: slateTexture(), color: 0xc8ccd2, roughness: 0.7 }),
    // top-down orthophoto: the plateau membrane is light grey-white, the north strip and the Union Club flats dark grey
    flat: std({ map: membraneTexture('#a09f9a', '120,120,117', '180,180,176', 0.16, 32), roughness: 0.95 }), // alt/dorms-north: light grey with lap seams every 1 m (was near-white glare from the air)
    pave: std({ map: paverTexture(), roughness: 0.92 }), paveh: std({ map: herringTexture(), roughness: 0.92 }), farstone: std({ color: 0x9f9480, roughness: 0.9 }), mulch: std({ map: mulchTexture(), roughness: 1 }), flatd: std({ map: membraneTexture('#4a4d52', '20,22,24', '95,98,102'), roughness: 0.95 }),
    dark: std({ color: 0x3a332d, roughness: 0.75 }), door: std({ color: 0xb3a68f, roughness: 0.6 }), // alt/dorms-north: warm putty-taupe doors (photos 03 / wc)
    frame: std({ color: 0xd8cfb8, roughness: 0.55 }), wood: std({ color: 0x4a3324, roughness: 0.6 }), deck: std({ color: 0x9c7650, roughness: 0.9 }),
    plate: std({ color: 0x2b3640, roughness: 0.6, metalness: 0.3 }), steel: std({ color: 0x777a7e, roughness: 0.4, metalness: 0.7 }), copper: std({ color: 0x5f8c78, roughness: 0.6, metalness: 0.4 }),
    glass: std({ vertexColors: true, color: 0xffffff, roughness: 0.05, metalness: 0.4, envMapIntensity: 0.9 }),
  };
}

export async function build(G, zone) {
  const M = materials(), buckets = new Map();
  const bk = (k, mat, colored, sx = 1, sy = 1) => { if (!buckets.has(k)) { const b = new Bucket(mat, colored); b.sx = sx; b.sy = sy; buckets.set(k, b); } return buckets.get(k); };
  const W = bk('brick', M.brick, true, 1 / 3.6, 1 / 3.6), S = bk('stone', M.stone, false, 0.5, 0.5), SL = bk('slate', M.slate), FL = bk('flat', M.flat, false, 0.25, 0.25), CS = bk('cstone', M.stone, false, 0.5, 0.5),
    DK = bk('dark', M.dark), FR = bk('frame', M.frame), PL = bk('plate', M.plate), GL = bk('glass', M.glass, true), WD = bk('wood', M.wood), ST = bk('steel', M.steel), CU = bk('copper', M.copper), FW = bk('far', M.far), CW = bk('cbrick', M.brick, true, 1 / 3.6, 1 / 3.6),
    FD = bk('flatd', M.flatd, false, 0.25, 0.25), HG = bk('hedge', M.hedge), DE = bk('deck', M.deck), SC = bk('slatec', M.slatec), DR = bk('door', M.door);
  // alt/dorms-north: ground cover (pavers, mulch) and the far-only masses (frontispiece, porte-cochere, gables, court walls); every 'far*' bucket is drawn only beyond FAR
  const PV = bk('pave', M.pave, false, 0.5, 0.5), MU = bk('mulch', M.mulch, false, 0.5, 0.5), FS = bk('farstone', M.farstone), CB = bk('curb', M.stone, false, 0.5, 0.5), PH = bk('paveh', M.paveh, false, 0.5, 0.5);
  const ROOT = new Set(['slate', 'slatec', 'flat', 'flatd', 'pave', 'paveh', 'mulch']), far = new Group(), near = new Group(), root = new Group(), rect = [];
  const tint = () => { const v = 0.74 + rnd() * 0.16; return [v, v * (0.9 + rnd() * 0.06), v * (0.92 + rnd() * 0.08)]; };
  const glassCol = () => { const v = 0.9 + rnd() * 0.6; return [0.2 * v, 0.29 * v, 0.35 * v]; }; // Street View: pale sky-blue panes in cream frames
  const coverage = [];

  // ----- one wall face from a to b (outward normal on the right of a->b in x,z), y from base to top -----
  function facade(a, b, base, top, st = {}) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.25) return;
    const ux = dx / L, uz = dz / L, nx = uz, nz = -ux, uo = (a[0] * 0.37 + a[1] * 0.61) % 1.7;
    const P = (u, y, o = 0) => [a[0] + ux * u + nx * o, y, a[1] + uz * u + nz * o];
    const uvf = (B, u, y) => [(u + uo) * B.sx, y * B.sy];
    const face = (B, u0, y0, u1, y1, o = 0, col) => B.q(P(u0, y0, o), P(u0, y1, o), P(u1, y1, o), P(u1, y0, o), col, [[u0, y0], [u0, y1], [u1, y1], [u1, y0]].map(([u, y]) => uvf(B, u, y)));
    const wall = (u0, y0, u1, y1, o = 0) => { if (!(u1 - u0 > 0.02 && y1 - y0 > 0.02)) return; const sb = st.stoneBase || 0; // alt/dorms-north: stoneBase = limestone base course (photos 01 / wc: basement windows in a buff stone band)
      if (sb > y0 && !st.stoneWalls) { const ym = Math.min(sb, y1); face(S, u0, y0, u1, ym, o); if (y1 > sb + 0.02) face(W, u0, sb, u1, y1, o, tint()); return; }
      face(st.stoneWalls ? S : W, u0, y0, u1, y1, o, tint()); };
    const bar = (B, u0, y0, u1, y1, o, d) => {
      face(B, u0, y0, u1, y1, o + d);
      B.q(P(u0, y0, o), P(u0, y1, o), P(u0, y1, o + d), P(u0, y0, o + d)); B.q(P(u1, y0, o + d), P(u1, y1, o + d), P(u1, y1, o), P(u1, y0, o)); B.q(P(u0, y1, o + d), P(u1, y1, o + d), P(u1, y1, o), P(u0, y1, o));
    };
    const H = top - base, SB = st.stone || S;
    FW.q(P(0, base, 0), P(0, top, 0), P(L, top, 0), P(L, base, 0), null, [[0, 0], [0, H / 9], [L / 37, H / 9], [L / 37, 0]]); // far LOD: the rectified north-wing photo (37 x 9 m) on every face
    // plinth, belt course, cornice
    if (!st.noPlinth) { face(S, 0, base, L, base + 0.6, 0.07); S.q(P(0, base + 0.6, 0.07), P(L, base + 0.6, 0.07), P(L, base + 0.6, 0), P(0, base + 0.6, 0)); }
    for (const by of st.belts || []) { face(S, 0, by - 0.15, L, by + 0.15, 0.1); S.q(P(0, by + 0.15, 0.1), P(L, by + 0.15, 0.1), P(L, by + 0.15, 0), P(0, by + 0.15, 0)); S.q(P(0, by - 0.15, 0), P(L, by - 0.15, 0), P(L, by - 0.15, 0.1), P(0, by - 0.15, 0.1)); }
    if (st.cornice !== false) { // stone cornice + coping (roof bays) or eave band (under the slate)
      face(CS, 0, top - 0.45, L, top - 0.1, 0.18); CS.q(P(0, top - 0.1, 0.18), P(L, top - 0.1, 0.18), P(L, top - 0.1, 0), P(0, top - 0.1, 0)); CS.q(P(0, top - 0.45, 0), P(L, top - 0.45, 0), P(L, top - 0.45, 0.18), P(0, top - 0.45, 0.18));
    }
    // frame + glass: openings are {u0,u1,ya,yb,cols,rows,arch,tr (transom y)}
    const lights = (w, o) => {
      const { u0, u1, ya, yb } = w, cols = w.cols || 2, rows = w.rows || 3, spring = w.arch ? yb - (u1 - u0) / 2 : yb, gw = (u1 - u0) / cols, gh = (spring - ya) / rows, uc = (u0 + u1) / 2, r = (u1 - u0) / 2;
      face(PL, u0, ya, u1, spring, o);
      for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) face(GL, u0 + c * gw + 0.04, ya + q * gh + 0.04, u0 + (c + 1) * gw - 0.04, ya + (q + 1) * gh - 0.04, o + 0.03, glassCol());
      for (let c = 1; c < cols; c++) bar(FR, u0 + c * gw - 0.04, ya, u0 + c * gw + 0.04, w.arch ? yb - 0.05 : spring, o, 0.11);
      for (let q = 1; q < rows; q++) bar(FR, u0, ya + q * gh - 0.035, u1, ya + q * gh + 0.035, o, 0.09);
      if (w.arch) { // semicircular head: dark plate fan + glass fan, ring of stone
        const N = 8; let prev = [uc - r, spring];
        for (let i = 1; i <= N; i++) {
          const th = Math.PI - (i * Math.PI) / N, cur = [uc + r * Math.cos(th), spring + r * Math.sin(th)];
          PL.q(P(prev[0], prev[1], o), P(uc, spring, o), P(uc, spring, o), P(cur[0], cur[1], o));
          tri(GL, P(prev[0] * 0.96 + uc * 0.04, prev[1] * 0.96 + spring * 0.04, o + 0.03), P(uc, spring + 0.02, o + 0.03), P(cur[0] * 0.96 + uc * 0.04, cur[1] * 0.96 + spring * 0.04, o + 0.03), glassCol());
          S.q(P(prev[0] * 1.08 - uc * 0.08, spring + (prev[1] - spring) * 1.08, o + 0.02), P(prev[0], prev[1], o + 0.02), P(cur[0], cur[1], o + 0.02), P(cur[0] * 1.08 - uc * 0.08, spring + (cur[1] - spring) * 1.08, o + 0.02));
          prev = cur;
        }
      }
    };
    const opening = (w) => {
      const d = 0.25, { u0, u1, ya, yb } = w, sp = w.arch ? yb - (u1 - u0) / 2 : yb, uc = (u0 + u1) / 2, r = (u1 - u0) / 2;
      // reveals
      W.q(P(u0, ya, 0), P(u0, sp, 0), P(u0, sp, -d), P(u0, ya, -d), tint()); W.q(P(u1, ya, -d), P(u1, sp, -d), P(u1, sp, 0), P(u1, ya, 0), tint());
      if (!w.arch) W.q(P(u0, yb, 0), P(u0, yb, -d), P(u1, yb, -d), P(u1, yb, 0), tint());
      else for (let i = 0; i < 8; i++) { const ta = Math.PI - ((i + 0.5) * Math.PI) / 8; tri(W, P(uc + r * Math.cos(Math.PI - (i * Math.PI) / 8), sp + r * Math.sin(Math.PI - (i * Math.PI) / 8), 0), P(uc + r * Math.cos(Math.PI - ((i + 1) * Math.PI) / 8), sp + r * Math.sin(Math.PI - ((i + 1) * Math.PI) / 8), 0), P(ta > Math.PI / 2 ? u0 : u1, yb, 0), tint()); const t0 = Math.PI - (i * Math.PI) / 8, t1 = Math.PI - ((i + 1) * Math.PI) / 8; W.q(P(uc + r * Math.cos(t0), sp + r * Math.sin(t0), 0), P(uc + r * Math.cos(t0), sp + r * Math.sin(t0), -d), P(uc + r * Math.cos(t1), sp + r * Math.sin(t1), -d), P(uc + r * Math.cos(t1), sp + r * Math.sin(t1), 0), tint()); }
      S.q(P(u0 - 0.06, ya, 0.09), P(u1 + 0.06, ya, 0.09), P(u1 + 0.06, ya, -d), P(u0 - 0.06, ya, -d)); face(S, u0 - 0.06, ya - 0.13, u1 + 0.06, ya, 0.09); // sill
      lights(w, -d);
      if (w.surround !== false) { bar(S, u0 - 0.2, ya - 0.13, u0, w.arch ? sp : yb + 0.28, 0, 0.07); bar(S, u1, ya - 0.13, u1 + 0.2, w.arch ? sp : yb + 0.28, 0, 0.07); if (!w.arch) bar(S, u0, yb, u1, yb + 0.28, 0, 0.07); }
    };
    // layout: rows of openings; pieces of brick around them
    const rows = st.rows ? st.rows(L, base, top) : [];
    if (!rows.length || L < 2.4) { wall(0, base, L, top); }
    else {
      let prev = base;
      for (const row of rows) {
        const ws = row.wins.filter((w) => w.u0 >= 0.5 && w.u1 <= L - 0.5).sort((p, q) => p.u0 - q.u0);
        wall(0, prev, L, row.ya); let cur = 0;
        for (const w of ws) { if (w.u0 < cur) continue; wall(cur, row.ya, w.u0, row.yb); cur = w.u1; const o = { ya: row.ya, yb: row.yb, ...w }; wall(w.u0, row.ya, w.u1, o.ya); wall(w.u0, o.yb, w.u1, row.yb); opening(o); }
        wall(cur, row.ya, L, row.yb); prev = row.yb;
      }
      wall(0, prev, L, top);
    }
    for (const f of st.extra || []) f({ P, face, bar, wall, L, base, top, ux, uz, nx, nz });
    if (st.dormers && L > 12) dormers(a, b, L, P, st.dormerPitch || 9.6);
    return { P, L };
  }

  // ----- row builders -----
  const pitchRow = (L, pitch, w, ya, yb, o = {}) => { const n = Math.max(1, Math.floor((L - 1.4) / pitch)), m = (L - n * pitch) / 2, wins = []; for (let k = 0; k < n; k++) { const c = m + (k + 0.5) * pitch; wins.push({ u0: c - w / 2, u1: c + w / 2, ...o }); } return { ya, yb, wins }; };
  const STYLES = {
    // tall 3-light stone-mullioned windows, 3.4 x 4.8 m at 5.2 m pitch (north wing, Street View 2009 fitted at 22 m from the wall)
    hall: (L, b, t) => [pitchRow(L, 5.2, 3.4, b + 1.5, b + 6.3, { cols: 3, rows: 4 })],
    // alt/dorms-north, photo 08 (north face of the Great Hall wing): short 3-light ground-floor windows, stone belt at 3.0, tall 3-light hall windows with a transom above
    hallRear: (L, b, t) => [pitchRow(L, 5.2, 3.4, b + 0.95, b + 2.55, { cols: 3, rows: 2 }), pitchRow(L, 5.2, 3.4, b + 3.45, b + 7.45, { cols: 3, rows: 4 })],
    // alt/dorms-north, photos 01 / wc (south front): basement pairs in the limestone base, round-arched 3-light windows, paired squares under the eave
    south: (L, b, t) => [pitchRow(L, 4.6, 1.9, b + 0.35, b + 1.2, { cols: 2, rows: 1 }), pitchRow(L, 4.6, 2.4, b + 2.1, b + 5.7, { cols: 3, rows: 3, arch: true }), pitchRow(L, 4.6, 1.9, b + 6.3, b + 7.6, { cols: 2, rows: 2 })],
    // front-high bay west of the tower (photo 01 left, wc): basement pairs, then tall round-arched 3-light windows to 6.9 m
    tallArch: (L, b, t) => [pitchRow(L, 4.3, 1.9, b + 0.35, b + 1.2, { cols: 2, rows: 1 }), pitchRow(L, 4.3, 2.5, b + 1.95, b + 6.9, { cols: 3, rows: 4, arch: true })],
    punched: (L, b, t) => [pitchRow(L, 3.6, 1.5, b + 1.0, b + 3.4, { cols: 2, rows: 3 }), pitchRow(L, 3.6, 1.5, b + 5.3, b + 7.5, { cols: 2, rows: 3 })],
    arcade: (L, b, t) => [pitchRow(L, 3.6, 1.5, b + 1.2, b + 4.4, { cols: 2, rows: 3, arch: true }), pitchRow(L, 3.6, 1.5, b + 5.4, b + 7.6, { cols: 2, rows: 3 })],
    pavilion: (L, b, t) => [pitchRow(L, 3.2, 1.2, b + 1.1, Math.min(b + 2.9, t - 0.9), { cols: 2, rows: 2 })],
    porch: (L, b) => [pitchRow(L, 4.2, 1.9, b + 0.12, b + 2.85, { cols: 2, rows: 4, surround: false })],
    tower: (L, b, t) => [pitchRow(L, 3.4, 1.3, b + 14.2, b + 17.6, { cols: 2, rows: 3 })],
    none: () => [],
  };

  // measured east gable (Street View 2017, rectified east-gable.jpg): stone-framed arched triple 2.8 m wide, sill 2.0, crown 5.9, 0.9 m from the north corner; tall pair 7 m south of it; upper row of pairs
  const EASTROWS = (L) => [ // measured east gable (Street View 2017 fitted 12.8 m from the wall, rectified east-gable.jpg); u = 0 at the NORTH corner. Arched triple 4.0 m wide, sill 2.3, crown 6.1, u 8.2..12.2; window pairs 2.0..3.8 m
    { ya: 1.0, yb: 6.1, wins: [{ u0: 2.0, u1: 3.8, ya: 1.2, yb: 3.5, cols: 2, rows: 3 }, { u0: 8.2, u1: 12.2, ya: 2.3, yb: 6.1, cols: 3, rows: 3, arch: true }, ...pitchRow(L - 14.5, 3.6, 1.8, 1.2, 3.5, { cols: 2, rows: 3, ya: 1.2, yb: 3.5 }).wins.map((w) => ({ ...w, u0: w.u0 + 14.5, u1: w.u1 + 14.5 }))] },
    { ya: 6.2, yb: 7.9, wins: [{ u0: 2.0, u1: 3.8, cols: 2, rows: 2 }, ...pitchRow(L - 14.5, 3.6, 1.8, 6.2, 7.9, { cols: 2, rows: 2, ya: 6.2, yb: 7.9 }).wins.map((w) => ({ ...w, u0: w.u0 + 14.5, u1: w.u1 + 14.5 }))] }];
  // the east gable's window pairs (1.8 x 2.3 m, sills 1.2 and 6.2) repeated at 3.6 m: short faces and bays, where the arched triple would not fit
  const PAIRS = (L) => [{ ya: 1.0, yb: 3.7, wins: pitchRow(L, 3.6, 1.8, 1.2, 3.5, { cols: 2, rows: 3, ya: 1.2, yb: 3.5 }).wins }, { ya: 6.2, yb: 7.9, wins: pitchRow(L, 3.6, 1.8, 6.2, 7.9, { cols: 2, rows: 2 }).wins }];
  const SIDE = (L) => (L >= 20 ? EASTROWS(L) : PAIRS(L));
  const up = (rows, dy) => rows.map((r) => ({ ya: r.ya + dy, yb: r.yb + dy, wins: r.wins.map((w) => ({ ...w, ...(w.ya !== undefined && { ya: w.ya + dy }), ...(w.yb !== undefined && { yb: w.yb + dy }) })) }));
  // ----- slate skirt, plateau, dormers -----
  const R = ring(MAIN.flat()), Ro = offset(R, OH), Ri = offset(R, -DEP);
  const ySl = (d) => EAVE - 0.3 + SLOPE * (d + OH); // slate height at inward depth d from the wall line
  function dormers(a, b, L, P, pit) { // gabled stone-framed dormers on the slope behind this wall, every ~9.6 m
    const n = Math.floor((L - 6) / pit); if (n < 1) return;
    const m0 = (L - (n - 1) * pit) / 2, d0 = 0.9, y0 = ySl(d0) - 0.15, hw = 2.2, hp = 1.0, Wd = 2.4;
    for (let k = 0; k < n; k++) {
      const c = m0 + k * pit, u0 = c - Wd / 2, u1 = c + Wd / 2, o = -d0, ye = y0 + hw, yp = ye + hp, dE = (ye - (EAVE - 0.3)) / SLOPE - OH, dP = (yp - (EAVE - 0.3)) / SLOPE - OH;
      const p = (u, y, d) => P(u, y, -d);
      S.q(p(u0, y0, d0), p(u0, ye, d0), p(u1, ye, d0), p(u1, y0, d0), null, [[0, 0], [0, 2], [2, 2], [2, 0]]); // front wall (limestone)
      S.t(p(u0, ye, d0), p(c, yp, d0), p(u1, ye, d0), [[0, 0], [1, 1], [2, 0]]);
      PL.q(p(u0 + 0.25, y0 + 0.5, d0 - 0.02), p(u0 + 0.25, ye - 0.25, d0 - 0.02), p(u1 - 0.25, ye - 0.25, d0 - 0.02), p(u1 - 0.25, y0 + 0.5, d0 - 0.02));
      for (let i = 0; i < 2; i++) GL.q(p(u0 + 0.3 + i * 0.9, y0 + 0.55, d0 - 0.04), p(u0 + 0.3 + i * 0.9, ye - 0.3, d0 - 0.04), p(u0 + 0.9 + i * 0.9, ye - 0.3, d0 - 0.04), p(u0 + 0.9 + i * 0.9, y0 + 0.55, d0 - 0.04), glassCol());
      for (const s of [-1, 1]) { // cheek (slate) and roof plane
        const ue = c + s * (Wd / 2);
        SL.t(p(ue, y0, d0), p(ue, ye, d0), p(ue, ye, dE), [[0, 0], [0, hw], [dE - d0, hw]]);
        SL.q(p(ue, ye, d0), p(c, yp, d0), p(c, yp, dP), p(ue, ye, dE), null, [[0, 0], [Wd / 2, 0], [Wd / 2, dP - d0], [0, dE - d0]]);
      }
      void o;
    }
  }
  // slate strips (hips and valleys fall out of the mitred offsets), soffit, fascia
  const yE = EAVE - 0.3;
  R.forEach((p, i) => {
    const j = (i + 1) % R.length, a = Ro[i], b = Ro[j], c = Ri[j], d = Ri[i], w = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const A = [a[0], yE, a[1]], B = [b[0], yE, b[1]], C = [c[0], RIDGE, c[1]], D = [d[0], RIDGE, d[1]], hh = dist([(A[0] + B[0]) / 2, yE, (A[2] + B[2]) / 2], [(C[0] + D[0]) / 2, RIDGE, (C[2] + D[2]) / 2]);
    SL.q(A, B, C, D, null, [[0, 0], [w, 0], [w - 1.5, hh], [1.5, hh]]);
    DK.q([R[i][0], EAVE - 0.5, R[i][1]], [R[j][0], EAVE - 0.5, R[j][1]], [b[0], yE - 0.1, b[1]], [a[0], yE - 0.1, a[1]]); // soffit
    DK.q([a[0], yE - 0.1, a[1]], [b[0], yE - 0.1, b[1]], [b[0], yE + 0.12, b[1]], [a[0], yE + 0.12, a[1]]); // fascia
  });
  capHoles(FL, Ri, [ring([COURT.x0, COURT.z0, COURT.x1, COURT.z0, COURT.x1, COURT.z1, COURT.x0, COURT.z1])], RIDGE); // plateau, open over the courtyard
  { const pr = RIDGE + 0.45; for (let i = 0; i < Ri.length; i++) { const j = (i + 1) % Ri.length; CW.q([Ri[i][0], RIDGE, Ri[i][1]], [Ri[i][0], pr, Ri[i][1]], [Ri[j][0], pr, Ri[j][1]], [Ri[j][0], RIDGE, Ri[j][1]], tint(), [[0, 0], [0, 0.4], [3, 0.4], [3, 0]]); } } // low parapet round the plateau
  cap(FL, ring(FP.flat()), 0.02); cap(FL, ring(CLUB.flat()), 0.02); // floors of both footprints (closed underside)

  // ----- main-body walls -----
  R.forEach((a, i) => {
    const b = R[(i + 1) % R.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = dz / L;
    // measured layouts on every face: the north wing's 3-light hall windows (long faces) or the east gable's arched triple + pairs (east and short faces)
    const east = nx > 0.9 && a[0] > 290, hall = !east && L >= 20, style = hall ? 'hall' : 'east';
    const rear = hall && -dx / L < -0.9; // north-facing long face (photo 08)
    if (hall && -dx / L > 0.9 && a[0] > 258.5 && b[0] < 257.5) { // alt/dorms-north: south front, split at the tower; east of it the photo-01 rhythm (basement pairs, arches, squares)
      const m = [258, a[1]], SE = [273.7, 283.4]; // se-bay-2 stands in front of u 13..23: drop the lower rows there
      const southRows = (L2) => STYLES.south(L2, 0, EAVE).map((r, k) => (k < 2 ? { ...r, wins: r.wins.filter((w) => a[0] - w.u1 > SE[1] + 0.4 || a[0] - w.u0 < SE[0] - 0.4) } : r));
      facade(a, m, 0, EAVE, { rows: southRows, belts: [1.55], stoneBase: 1.55, dormers: true, dormerPitch: 13.1 });
      facade(m, b, 0, EAVE, { rows: STYLES.hall, belts: [6.6], dormers: true, dormerPitch: 13.1 });
      coverage.push([`main edge ${i} south (split at the tower)`, L.toFixed(1)]); return;
    }
    facade(a, b, 0, EAVE, { rows: rear ? STYLES.hallRear : hall ? STYLES.hall : east ? EASTROWS : PAIRS, belts: rear ? [3.0] : hall ? [6.6] : [], dormers: true, dormerPitch: 13.1 });
    coverage.push([`main edge ${i} ${style}${east ? ' (east gable, measured)' : ''}`, L.toFixed(1)]);
  });
  // ----- bays -----
  const bayRect = (bay) => ring([bay.x0, bay.z0, bay.x1, bay.z0, bay.x1, bay.z1, bay.x0, bay.z1]);
  for (const bay of BAYS) {
    const Rb = bayRect(bay), st = bay.style || 'plain', isTower = st === 'tower';
    Rb.forEach((a, i) => {
      const b = Rb[(i + 1) % Rb.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = dz / L, nz = -dx / L;
      if ([bay.omit, bay.omit2].some((o) => o && Math.abs(nx - o[0]) < 0.1 && Math.abs(nz - o[1]) < 0.1)) return;
      const rows = isTower ? null : bay.rows ? STYLES[bay.rows] : bay.h > 10 ? (L2) => [...SIDE(L2), ...up(SIDE(L2), 8.3)] : bay.h >= 8 ? (L2) => (L2 >= 20 ? STYLES.hall(L2, 0, 8.2) : PAIRS(L2)) : STYLES.pavilion;
      facade(a, b, 0, bay.h, { rows, belts: isTower ? TBELTS : bay.stoneBase ? [bay.stoneBase] : bay.h > 10 ? [8.4] : bay.h >= 8 && L >= 20 ? [6.6] : [], cornice: true, stoneWalls: bay.walls === 'stone', stoneBase: bay.stoneBase });
    });
    cap(FL, Rb, bay.h);
    if (!isTower && !bay.balustrade) for (let i = 0; i < Rb.length; i++) { const j = (i + 1) % Rb.length; CW.q([Rb[i][0], bay.h, Rb[i][1]], [Rb[i][0], bay.h + 0.6, Rb[i][1]], [Rb[j][0], bay.h + 0.6, Rb[j][1]], [Rb[j][0], bay.h, Rb[j][1]], tint(), [[0, 0], [0, 0.6], [3, 0.6], [3, 0]]); }
    cap(FL, Rb, 0.02);
  }

  // ----- Union Club Hotel: brick blocks with slate hip / mansard roofs and dark flat tops (DSM heights, OSM outline) -----
  const OHC = 0.45;
  function hip(x0, z0, x1, z1, eave, top, ins) {
    const R0 = ring([x0, z0, x1, z0, x1, z1, x0, z1]), k = Math.min(ins, (x1 - x0) / 2 - 0.05, (z1 - z0) / 2 - 0.05), Ro2 = offset(R0, OHC), Ri2 = offset(R0, -k), yE2 = eave - 0.2, hh = Math.hypot(k + OHC, top - yE2);
    R0.forEach((p, i) => {
      const j = (i + 1) % R0.length, a = Ro2[i], b = Ro2[j], c = Ri2[j], d = Ri2[i], w = Math.hypot(b[0] - a[0], b[1] - a[1]), wi = Math.hypot(c[0] - d[0], c[1] - d[1]);
      SC.q([a[0], yE2, a[1]], [b[0], yE2, b[1]], [c[0], top, c[1]], [d[0], top, d[1]], null, [[0, 0], [w, 0], [(w + wi) / 2, hh], [(w - wi) / 2, hh]]);
      DK.q([R0[i][0], eave - 0.35, R0[i][1]], [R0[j][0], eave - 0.35, R0[j][1]], [b[0], yE2 - 0.1, b[1]], [a[0], yE2 - 0.1, a[1]]); // soffit
      DK.q([a[0], yE2 - 0.1, a[1]], [b[0], yE2 - 0.1, b[1]], [b[0], yE2 + 0.1, b[1]], [a[0], yE2 + 0.1, a[1]]); // fascia
    });
    cap(FD, Ri2, top);
  }
  const floors = (n, f0, fh, wh) => (L) => Array.from({ length: n }, (_, k) => pitchRow(L, 3.4, 1.5, f0 + k * fh + 0.5, f0 + k * fh + 0.5 + wh, { cols: 2, rows: 2 }));
  const rectWalls = (x0, z0, x1, z1, h, st, omit = []) => {
    const Rb = ring([x0, z0, x1, z0, x1, z1, x0, z1]);
    Rb.forEach((a, i) => { const b = Rb[(i + 1) % Rb.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if (omit.some((o) => Math.abs(nx - o[0]) < 0.1 && Math.abs(nz - o[1]) < 0.1)) return; facade(a, b, 0, h, st); });
    return Rb;
  };
  const CLUBS = [ // x0 z0 x1 z1, eave, flat top, mansard inset, floors [n, first sill floor, storey, window height]
    { id: 'club-north', x0: 272.7, z0: 153, x1: 301.1, z1: 168.4, eave: 16, top: 18.4, ins: 2.2, fl: [5, 0.9, 3.0, 1.8] },
    { id: 'club-west', x0: 265.9, z0: 157, x1: 281.7, z1: 195.7, eave: 16, top: 18.38, ins: 2.2, fl: [5, 0.9, 3.0, 1.8] },
    { id: 'club-mid', x0: 280.6, z0: 195.5, x1: 296.7, z1: 230.3, eave: 10.4, top: 13.2, ins: 3, fl: [3, 1.0, 3.1, 1.8] },
    { id: 'club-south', x0: 270.9, z0: 230.3, x1: 287.9, z1: 263.8, eave: 10.4, top: 13.1, ins: 3, fl: [3, 1.0, 3.1, 1.8], omit: [[0, 1]] },
    { id: 'club-east-low', x0: 287.9, z0: 231.4, x1: 296.3, z1: 264, eave: 4.8, top: 6.6, ins: 2, fl: [1, 0.6, 3.0, 2.2] },
  ];
  for (const c of CLUBS) {
    rectWalls(c.x0, c.z0, c.x1, c.z1, c.eave, { rows: floors(...c.fl), belts: c.eave > 12 ? [c.fl[1] + c.fl[2] - 0.2] : [] }, c.omit);
    hip(c.x0, c.z0, c.x1, c.z1, c.eave, c.top, c.ins);
    coverage.push([c.id, `${(c.x1 - c.x0).toFixed(1)} x ${(c.z1 - c.z0).toFixed(1)} eave ${c.eave} top ${c.top}`]);
  }
  for (const [x0, z0, x1, z1, h] of [[274, 189, 283, 195.7, 21.4], [281.7, 168.4, 293.3, 195.5, 6], [290, 225, 296.5, 230.5, 15.2]]) { // stair tower, court fill, penthouse
    const Rb = rectWalls(x0, z0, x1, z1, h, { rows: h > 7 ? floors(Math.floor(h / 3.1) - 1, 0.9, 3.0, 1.6) : STYLES.pavilion, cornice: true });
    cap(FD, Rb, h); for (let i = 0; i < Rb.length; i++) { const j = (i + 1) % Rb.length; CW.q([Rb[i][0], h, Rb[i][1]], [Rb[i][0], h + 0.5, Rb[i][1]], [Rb[j][0], h + 0.5, Rb[j][1]], [Rb[j][0], h, Rb[j][1]], tint(), [[0, 0], [0, 0.5], [3, 0.5], [3, 0]]); }
  }

  const FEAT = featureBuilders({ DR, bk, S, CS, DK, WD, GL, PL, ST, CU, CW, FL, FR, glassCol, tint, SL, W, FD, HG, DE, M, FW, FS, PV, MU, CB, PH });
  FEAT.tower(); FEAT.frontispiece(); FEAT.hedge(); FEAT.westPavilion(); FEAT.court(); FEAT.roofStuff(); FEAT.porte();
  FEAT.porch(); FEAT.gables(); FEAT.grounds(); FEAT.farMasses();

  // ----- assemble -----
  let tris = 0, trisFar = 0, trisRoot = 0; const byBucket = {}, siteMeshes = [];
  for (const [k, b] of buckets) {
    const m = b.mesh(), n = b.p.length / 9; byBucket[k] = n; if (k === 'pave' || k === 'paveh' || k === 'mulch' || k === 'curb') siteMeshes.push(m);
    if (k.startsWith('far')) { far.add(m); trisFar += n; } else { (ROOT.has(k) ? root : near).add(m); tris += n; if (ROOT.has(k)) trisRoot += n; }
    if (k === 'pave' || k === 'paveh' || k === 'mulch') m.castShadow = false;
  }
  const props = new Group(); props.name = 'props'; FEAT.props(props); near.add(props); M.slate.name = 'tile'; /* 'tile' = roof material tools/hotspot-holes.mjs looks for from below */ root.add(near, far);
  // near/far swap driven by the render camera (onBeforeRender), so it works in any scene (G.camera may not exist); far = one textured quad per wall (> FAR m)
  const c = { x: 262, z: 235 }, upd = () => {}, pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, camera) => { const d = Math.hypot(camera.position.x - c.x, camera.position.z - c.z) > FAR + (far.visible ? -10 : 0); near.visible = !d; far.visible = d; };
  far.visible = false; root.add(pump);
  // alt/dorms-north: the loader lifts this sprawling module (bbox diagonal > 160 m) by one median, T.footprintBaseY(bbox rect), and does not flatten the
  // ground, so flat pavers at y 0.06 vanish under the lawn wherever the campus rises. Drape the site layer (pavers, beds, curbs, ground props) on the real
  // terrain relative to that same median, clamped to +-1.5 m. The building itself stays on the one base.
  const T = G && G.terrain && typeof G.terrain.heightAt === 'function' && typeof G.terrain.footprintBaseY === 'function' && !G.terrain.flat ? G.terrain : null;
  if (T) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; const sz = new Vector3(); root.updateMatrixWorld(true);
    root.traverse((o) => { const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld); if (b.isEmpty() || b.getSize(sz).length() < 0.05) return; x0 = Math.min(x0, b.min.x); z0 = Math.min(z0, b.min.z); x1 = Math.max(x1, b.max.x); z1 = Math.max(z1, b.max.z); });
    const med = T.footprintBaseY([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), hc = new Map();
    const dy = (x, z) => { const X = Math.round(x * 2), Z = Math.round(z * 2), k = X * 100003 + Z; let v = hc.get(k); if (v === undefined) { v = Math.max(-1.5, Math.min(1.5, T.heightAt(X / 2, Z / 2) - med)); hc.set(k, v); } return v; };
    if (isFinite(med)) for (const m of siteMeshes.concat(FEAT.site)) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + dy(p.getX(i), p.getZ(i))); p.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); }
  }
  const group = new Group(); group.name = 'union'; group.add(root); group.userData.stats = { tris: Math.round(tris), trisFar: Math.round(trisFar), trisRoot: Math.round(trisRoot), farTotal: Math.round(trisRoot + trisFar), byBucket, coverage };
  if (typeof window !== 'undefined') window.__unionTris = group.userData.stats;
  const solids = [
    FP.map((p) => [p[0], p[1]]), [[246.4, 301.5], [255.5, 301.5], [255.5, 309.7], [246.4, 309.7]], // PMU + entrance steps
    CLUB.map((p) => [p[0], p[1]]),
    ...[[300, 254], [306.8, 254], [300, 260], [306.8, 260]].map(([x, z]) => [[x - 0.1, z - 0.1], [x + 1.1, z - 0.1], [x + 1.1, z + 1.1], [x - 0.1, z + 1.1]]), // porte-cochere piers
    [[309.15, 250.9], [309.8, 250.9], [309.8, 264.1], [309.15, 264.1]], // Grant St planter wall
    [[243.2, 316.4], [260.8, 316.4], [260.8, 320.6], [243.2, 320.6]], // PURDUE hedge
  ];
  // roof albedo hook (v6-roofs-ground): setRoofAlbedo({ slate, flat }, { slateRepeat, flatRepeat }) swaps the slate / membrane maps for Google-derived roof textures; also honours G.roofAlbedo at build time
  const setRoofAlbedo = (maps = {}, rep = {}) => { for (const [k, m] of [['slate', M.slate], ['flat', M.flat]]) if (maps[k]) { const t = maps[k]; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rep[k + 'Repeat'] ?? 1, rep[k + 'Repeat'] ?? 1); t.colorSpace = SRGBColorSpace; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; } };
  if (G && G.roofAlbedo) setRoofAlbedo(G.roofAlbedo, G.roofAlbedo);
  return { id: 'union', group, solids, update: upd, setRoofAlbedo, stats: group.userData.stats, view: VIEW, clear: FEAT.clear };
}
// fast-travel view (alt/dorms-north): on the south lawn below the PURDUE hedge, looking north at the entrance tower (yaw 0 = -z)
const VIEW = { x: 251, z: 342, yaw: 0 };

// plateau cap with holes (Shape + Path holes), same triangle / uv mapping as facades.cap
function capHoles(B, r, holes, y) {
  const s = new Shape(); r.forEach((p, i) => (i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])));
  for (const h of holes) { const p = new Path(); h.forEach((q, i) => (i ? p.lineTo(q[0], -q[1]) : p.moveTo(q[0], -q[1]))); s.holes.push(p); }
  const g = new ShapeGeometry(s), pos = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) { const v = [0, 1, 2].map((k) => [pos.getX(ix[i + k]), y, -pos.getY(ix[i + k])]); B.t(v[0], v[1], v[2], v.map((p) => [p[0], p[2]])); }
  g.dispose();
}

// ---------- hand-built features: tower, frontispiece with steps, PURDUE hedge, west pavilion entrance, plateau court, roof stuff, porte-cochere, props ----------
function featureBuilders(K) {
  const { DR, S, CS, DK, WD, GL, PL, ST, CU, CW, FL, FR, glassCol, tint, SL, W, FD, HG, DE, M, FW, FS, PV, MU, CB, PH } = K, tri = (B, a, b, c, col) => B.q(a, b, c, c, col);
  const shrubs = [], clear = [], site = [], rectP = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const box = (B, x0, y0, z0, x1, y1, z1) => {
    const sx = B.sx || 0.5, sy = B.sy || 0.5;
    const q = (a, b, c, d) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
      const uv = (p) => (ny >= nx && ny >= nz ? [p[0] * sx, p[2] * sy] : nx > nz ? [p[2] * sx, p[1] * sy] : [p[0] * sx, p[1] * sy]);
      B.q(a, b, c, d, B.c ? tint() : undefined, [uv(a), uv(b), uv(c), uv(d)]); };
    q([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]); q([x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]);
    q([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]); q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); q([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]); q([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]);
  };
  const bx = (B, a, b, c, d, e, f) => box(B, Math.min(a, d), Math.min(b, e), Math.min(c, f), Math.max(a, d), Math.max(b, e), Math.max(c, f));
  const pyramid = (B, cx, cz, hw, y0, y1) => { const c = [cx, y1, cz], k = [[cx - hw, cz - hw], [cx + hw, cz - hw], [cx + hw, cz + hw], [cx - hw, cz + hw]]; for (let i = 0; i < 4; i++) { const p = k[i], q = k[(i + 1) % 4]; B.q([p[0], y0, p[1]], [q[0], y0, q[1]], c, c, B.c ? glassCol() : undefined); } };
  // quads in a plane of constant z facing +z (x0 < x1)
  const fz = (B, x0, y0, x1, y1, z, col) => B.q([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col || (B.c ? tint() : undefined), [[x0 * 0.5, y0 * 0.5], [x1 * 0.5, y0 * 0.5], [x1 * 0.5, y1 * 0.5], [x0 * 0.5, y1 * 0.5]]);
  // arch profile on a south face: kind 'ell' (elliptical/segmental), 'tudor' (four-centred look: steep springs, slightly pointed crown), 'flat'
  const archY = (kind, u, rise) => kind === 'flat' ? 0 : kind === 'tudor' ? rise * Math.pow(Math.max(0, 1 - Math.abs(u)), 0.36) : rise * Math.sqrt(Math.max(0, 1 - u * u));
  // an opening in a south-facing stone face at z = zf: reveals, sill, back plate, glass grid, mullions/transoms, arch fan; caller draws the face around it
  function opening(xa, xb, ya, spring, rise, kind, zf, d, cols, rows, o = {}) {
    const xc = (xa + xb) / 2, r = (xb - xa) / 2, zb = zf - d, N = 14, pts = [];
    for (let i = 0; i <= N; i++) { const x = xa + (i / N) * (xb - xa); pts.push([x, spring + archY(kind, (x - xc) / r, rise)]); }
    CS.q([xa, ya, zb], [xa, ya, zf], [xa, spring, zf], [xa, spring, zb]); CS.q([xb, ya, zf], [xb, ya, zb], [xb, spring, zb], [xb, spring, zf]); // jambs
    CS.q([xa, ya, zf], [xa, ya, zb], [xb, ya, zb], [xb, ya, zf]); // sill reveal
    for (let i = 0; i < N; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; CS.q([x0, y0, zb], [x1, y1, zb], [x1, y1, zf], [x0, y0, zf]); } // head / intrados
    if (!o.noSill) box(CS, xa - 0.12, ya - 0.16, zf - 0.02, xb + 0.12, ya, zf + 0.12);
    if (o.door) return { pts, xc, r, zb };
    PL.q([xa, ya, zb], [xb, ya, zb], [xb, spring, zb], [xa, spring, zb]);
    const gw = (xb - xa) / cols, gh = (spring - ya) / rows;
    for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) fz(GL, xa + c * gw + 0.05, ya + q * gh + 0.05, xa + (c + 1) * gw - 0.05, ya + (q + 1) * gh - 0.05, zb + 0.03, glassCol());
    for (let i = 0; i < N; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (y0 - spring + y1 - spring < 0.02) continue; PL.q([x0, spring, zb], [x1, spring, zb], [x1, y1, zb], [x0, y0, zb]); GL.q([x0, spring + 0.04, zb + 0.03], [x1, spring + 0.04, zb + 0.03], [x1, Math.max(spring + 0.05, y1 - 0.05), zb + 0.03], [x0, Math.max(spring + 0.05, y0 - 0.05), zb + 0.03], glassCol()); }
    for (let c = 1; c < cols; c++) { const x = xa + c * gw, top = spring + archY(kind, (x - xc) / r, rise); box(FR, x - 0.05, ya, zb, x + 0.05, top, zb + 0.12); }
    for (let q = 1; q < rows; q++) box(FR, xa, ya + q * gh - 0.04, zb, xb, ya + q * gh + 0.04, zb + 0.1);
    if (rise > 0) { box(FR, xa, spring - 0.05, zb, xb, spring + 0.05, zb + 0.12); for (let i = 1; i < N; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (i < N) FR.q([x0, y0 - 0.25, zb + 0.1], [x1, y1 - 0.25, zb + 0.1], [x1, y1 - 0.12, zb + 0.1], [x0, y0 - 0.12, zb + 0.1]); } } // tracery ring
    return { pts, xc, r, zb };
  }
  // face pieces between an arch and a horizontal line yTop (spandrel), at z = zf
  const spandrel = (B, pts, yTop, zf) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (Math.min(y0, y1) >= yTop) continue; B.q([x0, Math.min(y0, yTop), zf], [x1, Math.min(y1, yTop), zf], [x1, yTop, zf], [x0, yTop, zf]); } };
  // a carved relief figure (robed, standing) on a south face: head, shoulders, tapering robe with folds, hands; all limestone
  const figure = (x, y0, zf, h, s = 1) => {
    box(CS, x - 0.26 * s, y0, zf, x + 0.26 * s, y0 + h * 0.62, zf + 0.16); box(CS, x - 0.2 * s, y0 + h * 0.62, zf, x + 0.2 * s, y0 + h * 0.82, zf + 0.2);
    box(CS, x - 0.11 * s, y0 + h * 0.84, zf + 0.02, x + 0.11 * s, y0 + h, zf + 0.22); for (const k of [-0.15, 0, 0.15]) box(CS, x + k * s - 0.03, y0 + 0.05, zf + 0.16, x + k * s + 0.03, y0 + h * 0.55, zf + 0.2);
    box(CS, x - 0.12 * s, y0 + h * 0.55, zf + 0.16, x + 0.12 * s, y0 + h * 0.63, zf + 0.26);
  };
  return {
    tower() { // brick tower 14.2 x 15.5 m, flat top 21.5 m (DSM parapet ~21 m above grade): top-third limestone bands, drops, plaques, crenellated parapet, corner pinnacles, central gablets
      const { x0, x1, z0, z1, yt } = TOWER;
      for (const [px, pz, sx, sz] of [[x0, z0, -1, -1], [x1, z0, 1, -1], [x1, z1, 1, 1], [x0, z1, -1, 1]]) {
        bx(CW, px + sx * 0.3, 12.6, pz + sz * 0.3, px - sx * 1.3, yt + 0.35, pz - sz * 1.3); bx(CS, px + sx * 0.42, 12.3, pz + sz * 0.42, px - sx * 1.42, 12.6, pz - sz * 1.42);
        for (const by of TBELTS) bx(CS, px + sx * 0.4, by - 0.16, pz + sz * 0.4, px - sx * 1.4, by + 0.16, pz - sz * 1.4);
        bx(CS, px + sx * 0.45, yt + 0.35, pz + sz * 0.45, px - sx * 1.45, yt + 0.6, pz - sz * 1.45);
        const cx = px - sx * 0.5, cz = pz - sz * 0.5; box(CS, cx - 0.4, yt + 0.4, cz - 0.4, cx + 0.4, yt + 0.85, cz + 0.4); box(CS, cx - 0.46, yt + 0.85, cz - 0.46, cx + 0.46, yt + 0.95, cz + 0.46); pyramid(CS, cx, cz, 0.38, yt + 0.95, yt + 1.4); // small corner finials (parapet nearly flat)
      }
      // the four faces as (start, direction, outward normal, length)
      const faces = [[[x0, z1], [1, 0], [0, 1], x1 - x0, true], [[x1, z0], [-1, 0], [0, -1], x1 - x0, true], [[x1, z1], [0, -1], [1, 0], z1 - z0, false], [[x0, z0], [0, 1], [-1, 0], z1 - z0, false]];
      for (const [a, d, n, L, front] of faces) {
        const fb = (B, u0, u1, y0, y1, o0, o1) => bx(B, a[0] + d[0] * u0 + n[0] * o0, y0, a[1] + d[1] * u0 + n[1] * o0, a[0] + d[0] * u1 + n[0] * o1, y1, a[1] + d[1] * u1 + n[1] * o1);
        const us = front ? [2.2, 3.5, 5.0, 6.6, 7.6, 9.2, 10.7, 12.0] : [2.2, 3.6, 5.2, 6.9, 8.6, 10.3, 11.9, 13.3];
        // top third (DD02 / tour photo): strong horizontal limestone bands alternating with brick courses, short pendant drops under the lowest band,
        // small carved plaques between the top band and the coping, a crenellated parapet with small pinnacle bumps
        for (const by of TBELTS) { fb(CS, -0.02, L + 0.02, by - 0.27, by + 0.27, 0, 0.13); fb(CS, -0.02, L + 0.02, by + 0.27, by + 0.33, 0, 0.06); }
        for (const u of us) { if (front && u > 4.4 && u < 9.9) continue; fb(CS, u - 0.13, u + 0.13, TBELTS[0] - 0.95, TBELTS[0] - 0.27, 0, 0.1); fb(CS, u - 0.07, u + 0.07, TBELTS[0] - 1.2, TBELTS[0] - 0.95, 0, 0.08); }
        for (let u = 2.0; u < L - 1.7; u += 1.6) { if (front && Math.abs(u - L / 2) < 1.2) continue; fb(S, u - 0.3, u + 0.3, TBELTS[3] + 0.45, yt - 0.35, 0, 0.09); fb(CS, u - 0.12, u + 0.12, TBELTS[3] + 0.62, yt - 0.52, 0.09, 0.14); }
        const Pq = (u, o) => [a[0] + d[0] * u + n[0] * o, a[1] + d[1] * u + n[1] * o];
        for (let u = 1.9; u < L - 1.6; u += 1.55) { if (front && Math.abs(u - L / 2) < 1.4) continue; fb(CS, u - 0.38, u + 0.38, yt + 0.2, yt + 0.49, -0.45, 0.12); const [cx, cz] = Pq(u, -0.16); pyramid(CS, cx, cz, 0.16, yt + 0.49, yt + 0.73); }
        if (front) { // central gablet on the coping (front and back): stone triangle with a finial
          const c = L / 2, P = (u, y, o) => [a[0] + d[0] * u + n[0] * o, y, a[1] + d[1] * u + n[1] * o];
          for (const o of [0.16, -0.18]) tri(CS, P(c - 1.0, yt - 0.3, o), P(c + 1.0, yt - 0.3, o), P(c, yt + 0.85, o));
          CS.q(P(c - 1.0, yt - 0.3, 0.16), P(c, yt + 0.85, 0.16), P(c, yt + 0.85, -0.18), P(c - 1.0, yt - 0.3, -0.18)); CS.q(P(c, yt + 0.85, 0.16), P(c + 1.0, yt - 0.3, 0.16), P(c + 1.0, yt - 0.3, -0.18), P(c, yt + 0.85, -0.18));
          fb(CS, c - 0.1, c + 0.1, yt + 0.8, yt + 1.25, -0.08, 0.08);
        }
      }
      for (const [a0, b0, a1, b1] of [[x0 - 0.12, z0 - 0.12, x1 + 0.12, z0 + 0.5], [x0 - 0.12, z1 - 0.5, x1 + 0.12, z1 + 0.12], [x0 - 0.12, z0, x0 + 0.5, z1], [x1 - 0.5, z0, x1 + 0.12, z1]]) box(CS, a0, yt - 0.12, b0, a1, yt + 0.2, b1); // coping
    },
    frontispiece() { // limestone frontispiece x 247.3..254.6 (OSM), tower face z 301.5: statue piers to 11.4 m, panel to 15.2 m, Tudor-arch oak doors with hood mould, fluted band, 6-light lancet window, carved band, big arched lancet window
      const xL = 247.3, xR = 254.6, pL = 248.6, pR = 253.3, zT = TOWER.z1, zP = 302.4, zR = 303.6, xc = (xL + xR) / 2;
      box(CS, xL, 0, zT, pL, 11.4, zR); box(CS, pR, 0, zT, xR, 11.4, zR); // piers
      for (const [a, b] of [[xL, pL], [pR, xR]]) { box(CS, a - 0.08, 0, zR - 0.1, b + 0.08, 0.9, zR + 0.08); box(CS, a + 0.12, 8.85, zR, b - 0.12, 9.05, zR + 0.12); box(CS, a + 0.05, 11.2, zR - 0.05, b - 0.05, 11.45, zR + 0.14); figure(a + (b - a) * 0.33, 9.05, zR, 2.1, 0.8); figure(a + (b - a) * 0.7, 9.05, zR, 2.05, 0.8); }
      // door: Tudor arch 3.9 m wide, spring 4.3, crown 5.8, recessed 0.7 m; four dark oak leaves with small lights, tracery fanlight
      fz(CS, pL, 0, pR, 1.0, zP);
      const D = opening(249.0, 252.9, 1.0, 4.3, 1.5, 'tudor', zP, 0.7, 4, 1, { door: true, noSill: true });
      const lancets = (xa, xb, cols, yTop, zb, h) => { const gw = (xb - xa) / cols; for (let c = 0; c < cols; c++) { const l = xa + c * gw, r = l + gw, m = (l + r) / 2, z = zb + 0.11, k = 0.2 * gw; tri(FR, [l, yTop - h, z], [l + k, yTop - h * 0.35, z], [l, yTop, z]); tri(FR, [l + k, yTop - h * 0.35, z], [m, yTop, z], [l, yTop, z]); tri(FR, [r, yTop - h, z], [r, yTop, z], [r - k, yTop - h * 0.35, z]); tri(FR, [r - k, yTop - h * 0.35, z], [r, yTop, z], [m, yTop, z]); } };
      for (let i = 0; i + 1 < D.pts.length; i++) { const [x0, y0] = D.pts[i], [x1, y1] = D.pts[i + 1], z = zP + 0.09; CS.q([x0, y0 + 0.08, z], [x1, y1 + 0.08, z], [x1, y1 + 0.34, z], [x0, y0 + 0.34, z]); CS.q([x0, y0 + 0.34, z], [x1, y1 + 0.34, z], [x1, y1 + 0.34, zP], [x0, y0 + 0.34, zP]); } // hood mould
      for (const x of [249.0, 252.9]) box(CS, x - 0.2, 3.7, zP, x + 0.2, 4.42, zP + 0.1); // label stops
      fz(CS, pL, 1.0, 249.0, 6.0, zP); fz(CS, 252.9, 1.0, pR, 6.0, zP); spandrel(CS, D.pts, 6.0, zP);
      for (let i = 0; i < 4; i++) { const a = 249.0 + i * 0.975; box(DR, a + 0.03, 1.0, D.zb, a + 0.945, 4.25, D.zb + 0.08); box(DR, a + 0.12, 1.25, D.zb + 0.08, a + 0.855, 2.6, D.zb + 0.11); fz(GL, a + 0.25, 3.0, a + 0.72, 3.75, D.zb + 0.1, [0.07, 0.1, 0.12]); box(ST, a + (i % 2 ? 0.08 : 0.8), 2.1, D.zb + 0.08, a + (i % 2 ? 0.14 : 0.86), 2.6, D.zb + 0.14); }
      PL.q([249.0, 4.3, D.zb], [252.9, 4.3, D.zb], [252.9, 4.3, D.zb], [249.0, 4.3, D.zb]);
      for (let i = 0; i + 1 < D.pts.length; i++) { const [x0, y0] = D.pts[i], [x1, y1] = D.pts[i + 1]; tri(GL, [x0, Math.max(4.3, y0 - 0.04), D.zb + 0.02], [xc, 4.3, D.zb + 0.02], [x1, Math.max(4.3, y1 - 0.04), D.zb + 0.02], [0.12, 0.16, 0.17]); }
      box(FR, 249.0, 4.25, D.zb, 252.9, 4.38, D.zb + 0.1); for (const x of [249.6, 250.3, 250.95, 251.6, 252.3]) box(FR, x - 0.035, 4.3, D.zb + 0.02, x + 0.035, 4.3 + archY('tudor', (x - xc) / 1.95, 1.5) - 0.05, D.zb + 0.08);
      lancets(249.0, 252.9, 6, 4.3 + 0.95, D.zb - 0.06, 0.5); // tracery heads in the fanlight
      // carved fluted band 6.0..7.6
      fz(CS, pL, 6.0, pR, 7.6, zP); for (let i = 0; i < 11; i++) { const x = 248.85 + i * 0.42; box(CS, x - 0.07, 6.15, zP, x + 0.07, 7.45, zP + 0.07); box(CS, x - 0.04, 5.95, zP, x + 0.04, 6.15, zP + 0.05); }
      box(CS, pL, 7.55, zP - 0.02, pR, 7.75, zP + 0.1);
      // 5-light, 3-row window 7.75..10.45
      const W5 = opening(249.15, 252.75, 7.75, 10.45, 0, 'flat', zP, 0.25, 6, 3); lancets(249.15, 252.75, 6, 10.45, W5.zb, 0.42); lancets(249.15, 252.75, 6, 9.55, W5.zb, 0.3);
      fz(CS, pL, 7.6, 249.15, 10.6, zP); fz(CS, 252.75, 7.6, pR, 10.6, zP); fz(CS, 249.15, 10.45, 252.75, 10.6, zP); fz(CS, 249.15, 7.6, 252.75, 7.75, zP);
      // carved band 10.6..12.4 (full width above the piers), drops
      fz(CS, pL, 10.6, pR, 11.4, zP); fz(CS, xL, 11.4, xR, 12.4, zP);
      for (let i = 0; i < 9; i++) { const x = 248.0 + i * 0.74; box(CS, x - 0.12, 11.55, zP, x + 0.12, 12.2, zP + 0.08); box(CS, x - 0.06, 11.25, zP, x + 0.06, 11.55, zP + 0.06); }
      // big window: 4.0 m wide, sill 12.4, spring 14.0, crown 15.6 (crown rises above the 15.2 m panel top into the brick, with a stone hood)
      const B2 = opening(248.95, 252.95, 12.4, 14.0, 1.6, 'ell', zP, 0.25, 7, 2); lancets(248.95, 252.95, 7, 14.0, B2.zb, 0.5);
      fz(CS, xL, 12.4, 248.95, 15.2, zP); fz(CS, 252.95, 12.4, xR, 15.2, zP); spandrel(CS, B2.pts, 15.2, zP); fz(CS, xL, 12.2, xR, 12.4, zP);
      const yS = 15.2, half = 2.0 * Math.sqrt(1 - Math.pow((yS - 14.0) / 1.6, 2));
      for (const [a, b] of [[xL, xc - half], [xc + half, xR]]) CS.q([a, yS, zT], [a, yS, zP], [b, yS, zP], [b, yS, zT]); // panel top
      for (const [x, s] of [[xL, -1], [xR, 1]]) CS.q([x, 11.4, s < 0 ? zP : zT], [x, 11.4, s < 0 ? zT : zP], [x, yS, s < 0 ? zT : zP], [x, yS, s < 0 ? zP : zT]); // panel sides above the piers
      for (let i = 0; i < 16; i++) { // stone hood round the arch: front ring + outer surface back to the tower face where it stands above the panel
        const t0 = Math.PI - (i * Math.PI) / 16, t1 = Math.PI - ((i + 1) * Math.PI) / 16, p = (t, k) => [xc + (2.0 + k) * Math.cos(t), 14.0 + (1.6 + k) * Math.sin(t)];
        const [a0, a1] = [p(t0, 0), p(t1, 0)], [b0, b1] = [p(t0, 0.32), p(t1, 0.32)];
        CS.q([a0[0], a0[1], zP + 0.04], [a1[0], a1[1], zP + 0.04], [b1[0], b1[1], zP + 0.04], [b0[0], b0[1], zP + 0.04]);
        if (b0[1] > yS - 0.05 || b1[1] > yS - 0.05) CS.q([b0[0], b0[1], zP + 0.04], [b1[0], b1[1], zP + 0.04], [b1[0], b1[1], zT], [b0[0], b0[1], zT]);
        if (a0[1] > yS || a1[1] > yS) CS.q([a0[0], Math.max(a0[1], yS), zP + 0.04], [b0[0], Math.max(b0[1], yS), zP + 0.04], [b1[0], Math.max(b1[1], yS), zP + 0.04], [a1[0], Math.max(a1[1], yS), zP + 0.04]);
      }
      // landing, two flights, cheek walls, lamp pedestals
      box(S, xL, 0, zT + 0.2, xR, 1.0, 304.8);
      for (let s = 0; s < 3; s++) box(S, 248.0, 0, 304.8 + s * 0.4, 253.9, 1.0 - (s + 1) * 0.167, 305.2 + s * 0.4);
      box(S, 247.6, 0, 306.0, 254.3, 0.5, 308.4); box(S, 246.4, 0, 308.4, 255.5, 0.333, 308.8); box(S, 246.4, 0, 308.8, 255.5, 0.167, 309.2);
      for (const [a, b] of [[247.35, 247.85], [254.05, 254.55]]) { box(CS, a, 0, zR, b, 1.35, 306.0); box(CS, a, 0, 306.0, b, 0.95, 308.3); }
      for (const [a, b] of [[246.55, 247.95], [253.95, 255.35]]) { box(CS, a, 0, 308.2, b, 1.6, 309.6); box(CS, a - 0.06, 1.6, 308.14, b + 0.06, 1.75, 309.66); box(CS, a - 0.05, 0, 308.15, b + 0.05, 0.25, 309.65); }
    },
    hedge() { // the PURDUE hedge (top-down orthophoto: capitals x 243..261, z 316.5..320.5), boxwood 0.85 m high, 3x5 cells of 0.8 m per letter
      const F = { P: ['111', '101', '111', '100', '100'], U: ['101', '101', '101', '101', '111'], R: ['111', '101', '111', '110', '101'], D: ['110', '101', '101', '101', '110'], E: ['111', '100', '111', '100', '111'] };
      [...'PURDUE'].forEach((ch, li) => F[ch].forEach((row, r) => [...row].forEach((v, c) => { if (v !== '1') return; const x = 243.3 + li * 3.0 + c * 0.8, z = 316.5 + r * 0.8, t = 0.66 - ((li * 7 + r * 3 + c) % 3) * 0.04; box(HG, x - 0.06, 0, z - 0.06, x + 0.86, t - 0.14, z + 0.86); box(HG, x + 0.06, t - 0.14, z + 0.06, x + 0.74, t + 0.02, z + 0.74); }))); // clipped boxwood: square cells with a softened, inset crown
    },
    get clear() { return clear; },
    get site() { return site; },
    porch() { // alt/dorms-north: front-low (x 201.2..226.5, z 297..301.6, h 3.6) as the limestone porch of photo 07: projecting piers with caps, a balustrade on the south and west edges
      const x0 = 201.2, x1 = 226.5, z1 = 301.6, z0 = 297, h = 3.6;
      for (const x of [x0 + 0.38, 207.55, 215.95, 224.35]) { box(S, x - 0.38, 0, z1 - 0.05, x + 0.38, h + 1.0, z1 + 0.32); box(S, x - 0.46, h + 1.0, z1 - 0.12, x + 0.46, h + 1.16, z1 + 0.42); box(S, x - 0.45, 0, z1 - 0.05, x + 0.45, 0.5, z1 + 0.39); }
      box(S, x0 - 0.32, 0, z0 + 0.2, x0 + 0.05, h + 1.0, z0 + 1.0); box(S, x0 - 0.42, h + 1.0, z0 + 0.1, x0 + 0.05, h + 1.16, z0 + 1.1);
      const rail = (ax, az, L, alongX, s) => { // s: sign of the inward direction
        const B = (u0, y0, u1, y1, o0, o1) => (alongX ? bx(S, ax + u0, y0, az + s * o0, ax + u1, y1, az + s * o1) : bx(S, ax + s * o0, y0, az + u0, ax + s * o1, y1, az + u1));
        B(0, h, L, h + 0.14, -0.04, 0.34); B(0, h + 0.68, L, h + 0.82, -0.06, 0.36);
        for (let u = 0.3; u < L - 0.15; u += 0.3) { B(u - 0.06, h + 0.14, u + 0.06, h + 0.68, 0.1, 0.22); B(u - 0.085, h + 0.3, u + 0.085, h + 0.46, 0.075, 0.245); }
      };
      rail(x0, z1, x1 - x0, true, -1); rail(x0, z0, z1 - z0, false, 1);
      for (let x = 203.2; x < x1 - 1; x += 4.2) box(DK, x - 1.1, 2.97, z1 + 0.01, x + 1.1, 3.05, z1 + 0.06); // dark bronze door heads (photo 07)
    },
    gables() { // alt/dorms-north: two brick cross-gables on the south slope (photo 07: the west corner and over the porch's east end), apex 14.3 m, stone coping, tall arched window; slate gable roofs run back to the plateau
      const zo = 297.04, zb = 297 - DEP, yA = 14.3, sx = 1 / 3.6;
      for (const [xa, xb] of [[201.2, 208.8], [218.8, 226.4]]) {
        const xc = (xa + xb) / 2, hw = (xb - xa) / 2, k = (yA - EAVE) / hw, uv = (p) => [p[0] * sx, p[1] * sx];
        const qa = [xa, EAVE - 0.6, zo], qb = [xb, EAVE - 0.6, zo], qc = [xb, EAVE, zo], qd = [xa, EAVE, zo], ap = [xc, yA, zo];
        W.q(qa, qb, qc, qd, tint(), [qa, qb, qc, qd].map(uv)); W.q(qd, qc, ap, ap, tint(), [qd, qc, ap, ap].map(uv));
        FW.q(qd, qc, ap, ap, null, [[0, 0], [hw / 18, 0], [hw / 37, 0.6], [hw / 37, 0.6]]);
        opening(xc - 1.05, xc + 1.05, 8.55, 11.1, 1.05, 'ell', zo, -0.09, 3, 3);
        for (const s of [-1, 1]) { // rake coping (front + top) and the slate gable roof plane
          const p0 = [xc + s * (hw + 0.22), EAVE - 0.05], p1 = [xc, yA + 0.22];
          const f = (x, y, z) => [x, y, z], A = f(p0[0], p0[1] - 0.34, zo + 0.12), Bq = f(p1[0], p1[1] - 0.34, zo + 0.12), C = f(p1[0], p1[1], zo + 0.12), D = f(p0[0], p0[1], zo + 0.12);
          S.q(A, Bq, C, D); S.q(D, C, f(p1[0], p1[1], zo - 0.45), f(p0[0], p0[1], zo - 0.45));
          const ex = xc + s * (hw + 0.3), ey = yA - k * (hw + 0.3) - 0.05, L = Math.hypot(hw + 0.3, yA - ey);
          SL.q([ex, ey, zo + 0.1], [xc, yA - 0.05, zo + 0.1], [xc, yA - 0.05, zb], [ex, ey, zb], null, [[0, 0], [L, 0], [L, zo - zb], [0, zo - zb]]);
          box(S, p0[0] - 0.25, EAVE - 0.7, zo - 0.1, p0[0] + 0.25, EAVE - 0.05, zo + 0.18); // kneeler
        }
        const dx = (yA - RIDGE) / k; SL.q([xc - dx, RIDGE, zb], [xc + dx, RIDGE, zb], [xc, yA - 0.05, zb], [xc, yA - 0.05, zb]);
        box(S, xc - 0.16, yA + 0.1, zo - 0.2, xc + 0.16, yA + 0.75, zo + 0.14); pyramid(S, xc, zo - 0.03, 0.2, yA + 0.75, yA + 1.05); // apex finial
      }
    },
    grounds() { // alt/dorms-north: paved terraces (Esri aerial + photos 07/08), planting beds with limestone seat-wall curbs, foundation beds; shrubs go to props()
      const gq = (B, x0, z0, x1, z1, y) => { const nx = Math.ceil((x1 - x0) / 2), nz = Math.ceil((z1 - z0) / 2); // <= 2 m cells so the layer can drape on the terrain
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = z0 + ((z1 - z0) * j) / nz, d = z0 + ((z1 - z0) * (j + 1)) / nz;
          B.q([a, y, d], [b, y, d], [b, y, c], [a, y, c], undefined, [[a * 0.5, d * 0.5], [b * 0.5, d * 0.5], [b * 0.5, c * 0.5], [a * 0.5, c * 0.5]]); } };
      const pave = (x0, z0, x1, z1, B = PV) => { gq(B, x0, z0, x1, z1, 0.06); clear.push(rectP(x0, z0, x1, z1)); };
      const bed = (x0, z0, x1, z1, curb, rows = 2, step = 1.5) => { gq(MU, x0, z0, x1, z1, curb ? 0.32 : 0.09); clear.push(rectP(x0, z0, x1, z1));
        if (curb) { box(CB, x0 - 0.3, 0, z0 - 0.3, x1 + 0.3, 0.42, z0); box(CB, x0 - 0.3, 0, z1, x1 + 0.3, 0.42, z1 + 0.3); box(CB, x0 - 0.3, 0, z0, x0, 0.42, z1); box(CB, x1, 0, z0, x1 + 0.3, 0.42, z1); }
        const w = x1 - x0, d = z1 - z0, along = w >= d, L = along ? w : d, n = Math.max(1, Math.floor(L / step));
        for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const t = (i + 0.5 + (r % 2) * 0.4) / n, o = (r + 0.5) / rows; if (t > 1) continue; const x = along ? x0 + t * w : x0 + o * w, z = along ? z0 + o * d : z0 + t * d; shrubs.push([x, z, 0.45 + rnd() * 0.3, curb ? 0.32 : 0.05]); }
      };
      pave(201.2, 301.6, 246.4, 315.6); // SW terrace (red pavers, photo 07)
      bed(202.6, 308.6, 212.4, 313.8, true); bed(214.6, 308.6, 224.4, 313.8, true); bed(226.6, 308.6, 236.4, 313.8, true, 2, 1.7); bed(238.6, 309.2, 244.6, 313.8, true, 2, 1.7);
      pave(258.2, 297.0, 296.5, 311.0); // SE plaza with café tables (aerial x 262..300)
      bed(262.0, 307.2, 272.0, 310.2, true, 1, 1.4); bed(282.0, 307.2, 292.0, 310.2, true, 1, 1.4);
      pave(201.0, 190.0, 247.0, 202.6, PH); // north court (photo 08: brick court, bollards, umbrellas)
      gq(MU, 242.6, 315.8, 261.6, 321.2, 0.08); clear.push(rectP(242.6, 315.8, 261.6, 321.2)); // mulch bed under the PURDUE hedge
      bed(199.6, 260.0, 201.3, 281.5, false, 1, 1.6); bed(199.4, 288.0, 201.0, 296.6, false, 1, 1.6); bed(199.0, 204.0, 200.6, 229.5, false, 1, 1.6); // foundation beds on the Memorial Mall (west) side
      bed(258.0, 258.6, 259.6, 275.6, false, 1, 1.8); bed(258.3, 221.0, 259.9, 244.4, false, 1, 1.8); bed(253.2, 203.5, 254.8, 219.5, false, 1, 1.8); // east side, along the courtyard walk
    },
    farMasses() { // alt/dorms-north: far-only stand-ins (the stone/brick detail buckets are near-only now): frontispiece, steps, porte-cochere attic and piers, court walls
      box(FS, 247.3, 0, 301.5, 254.6, 15.2, 303.6); box(FS, 246.4, 0, 303.6, 255.5, 1.0, 309.4); box(FS, 201.2, 3.6, 297.2, 226.5, 4.45, 301.6);
      box(FS, 296.3, 3.1, 254, 307.8, 5.7, 261); for (const px of [300, 306.8]) for (const pz of [254, 260]) box(FS, px, 0, pz, px + 1, 3.1, pz + 1);
      box(FS, TOWER.x0 - 0.15, TOWER.yt - 0.15, TOWER.z0 - 0.15, TOWER.x1 + 0.15, TOWER.yt + 0.45, TOWER.z1 + 0.15);
      const { x0, z0, x1, z1 } = COURT, fq = (a, b, c, d, L, H) => FW.q(a, b, c, d, null, [[0, 0], [0, H / 9], [L / 37, H / 9], [L / 37, 0]]);
      fq([x0, 3.5, z1], [x0, RIDGE, z1], [x0, RIDGE, z0], [x0, 3.5, z0], z1 - z0, RIDGE - 3.5); fq([x0, 3.5, z0], [x0, RIDGE, z0], [x1, RIDGE, z0], [x1, 3.5, z0], x1 - x0, RIDGE - 3.5); fq([x1, 3.5, z1], [x1, RIDGE, z1], [x0, RIDGE, z1], [x0, 3.5, z1], x1 - x0, RIDGE - 3.5);
      fq([224.5, 3.5, z0], [224.5, 10.3, z0], [224.5, 10.3, z1], [224.5, 3.5, z1], z1 - z0, 6.8);
    },
    westPavilion() { // 14.8 m box x 196.5..210.5, z 234..246.5: arched lobby door on the west face with a porte-cochere canopy on stone piers
      const x0 = 196.5, zc = 240.25, r = 1.2, ySp = 2.8, xf = x0;
      for (const s of [-1, 1]) box(S, xf - 0.25, 0.5, zc + s * (r + 0.55) - 0.25, xf, 6.5, zc + s * (r + 0.55) + 0.25);
      box(S, xf - 0.25, 0.5, zc - r - 0.3, xf, 0.9, zc + r + 0.3); box(CS, xf - 0.2, 6.5, zc - r - 0.8, xf, 7.1, zc + r + 0.8);
      const N = 8; for (let i = 0; i < N; i++) { const t0 = Math.PI - (i * Math.PI) / N, t1 = Math.PI - ((i + 1) * Math.PI) / N; tri(GL, [xf - 0.02, ySp + r * Math.sin(t0), zc + r * Math.cos(t0)], [xf - 0.02, ySp, zc], [xf - 0.02, ySp + r * Math.sin(t1), zc + r * Math.cos(t1)], [0.1, 0.3, 0.34]); }
      box(WD, xf - 0.05, 0.9, zc - r, xf - 0.02, ySp, zc + r);
      box(FL, x0 - 6.4, 3.5, 236.0, x0 - 0.2, 3.9, 244.5); box(S, x0 - 6.4, 3.9, 236.0, x0 - 6.2, 4.4, 244.5);
      for (const zz of [236.5, 244.0]) box(S, x0 - 6.0, 0, zz - 0.3, x0 - 5.4, 3.5, zz + 0.3);
      box(S, x0 - 6.4, 3.9, 236.0, x0 - 0.2, 4.0, 244.5);
    },
    court() { // plateau courtyard (COURT x 216.5..230, z 220..251): light wells at 3.5 m with decks, a flat block at 13.3 (north) and 12.1 (middle), a slate slope from 13.2 (x 230) to 10.3 (x 224.5)
      const { x0, z0, x1, z1 } = COURT, yW = 3.5, xs = 224.5;
      CW.q([x0, yW, z1], [x0, RIDGE, z1], [x0, RIDGE, z0], [x0, yW, z0], tint(), [[0, 0], [0, 1.4], [4.4, 1.4], [4.4, 0]]); // west wall (faces +x)
      CW.q([x0, yW, z0], [x0, RIDGE, z0], [x1, RIDGE, z0], [x1, yW, z0], tint(), [[0, 0], [0, 1.4], [2, 1.4], [2, 0]]); CW.q([x1, yW, z1], [x1, RIDGE, z1], [x0, RIDGE, z1], [x0, yW, z1], tint(), [[0, 0], [0, 1.4], [2, 1.4], [2, 0]]);
      CW.q([xs, yW, z0], [xs, 10.3, z0], [xs, 10.3, z1], [xs, yW, z1], tint(), [[0, 0], [0, 1], [4.4, 1], [4.4, 0]]); // wall under the slope (faces -x)
      SL.q([xs - 0.4, 10.1, z0], [xs - 0.4, 10.1, z1], [x1, RIDGE + 0.02, z1], [x1, RIDGE + 0.02, z0], null, [[0, 0], [z1 - z0, 0], [z1 - z0, 6.5], [0, 6.5]]);
      box(CW, x0, yW, z0, xs, 13.3, 226); box(FL, x0, 13.3, z0, xs, 13.4, 226); box(CW, x0, yW, 231.5, xs, 12.1, 244.5); box(FL, x0, 12.1, 231.5, xs, 12.2, 244.5);
      for (const [a, b] of [[226, 231.5], [244.5, z1]]) { box(DE, x0, yW - 0.1, a, xs, yW, b); box(CW, x0 + 0.2, yW, a + 0.4, x0 + 0.6, yW + 1.0, b - 0.4); }
      // windows on the court walls: pale panes in stone frames (2 rows)
      for (let z = 222; z < z1 - 1; z += 3.2) for (const y of [5.0, 8.4]) { GL.q([x0 + 0.03, y, z + 1.5], [x0 + 0.03, y + 2.0, z + 1.5], [x0 + 0.03, y + 2.0, z], [x0 + 0.03, y, z], glassCol()); }
    },
    roofStuff() { // plateau clutter (DSM/top-down): chimneys, plant boxes, the small glazed skylight, the penthouse at 15.1 m, dark north membrane strip, units on the east service roof
      for (const [x, z] of [[226, 213], [238, 262], [226.5, 282]]) { box(CW, x - 0.7, RIDGE, z - 0.7, x + 0.7, RIDGE + 3.4, z + 0.7); box(CS, x - 0.85, RIDGE + 3.4, z - 0.85, x + 0.85, RIDGE + 3.7, z + 0.85); }
      for (const [x0, z0, x1, z1, y] of [[213, 209, 222, 217, 2.2], [232, 255, 238, 260, 1.5], [225, 270, 229, 275, 1.8]]) { box(CW, x0, RIDGE, z0, x1, RIDGE + y, z1); box(FL, x0 - 0.2, RIDGE + y, z0 - 0.2, x1 + 0.2, RIDGE + y + 0.2, z1 + 0.2); }
      box(CW, 231, RIDGE, 278, 238, 15.1, 285); box(FL, 230.8, 15.1, 277.8, 238.2, 15.3, 285.2); // penthouse
      pyramid(GL, 225.6, 254.5, 1.1, RIDGE + 0.5, RIDGE + 1.6); box(CS, 224.3, RIDGE, 253.2, 226.9, RIDGE + 0.5, 255.8);
      FD.q([213, RIDGE + 0.03, 207.6], [213, RIDGE + 0.03, 219.6], [242, RIDGE + 0.03, 219.6], [242, RIDGE + 0.03, 207.6], null, [[0, 0], [0, 3], [7, 3], [7, 0]]);
      FD.q([242, RIDGE + 0.03, 207.6], [242, RIDGE + 0.03, 215.2], [247.8, RIDGE + 0.03, 215.2], [247.8, RIDGE + 0.03, 207.6], null, [[0, 0], [0, 2], [1.5, 2], [1.5, 0]]);
      for (const [a, b, c, d, y] of [[249.5, 223, 252.5, 229, 1.8], [254, 225.5, 257, 235.5, 1.2], [249.5, 233, 252, 240, 2.2], [254, 238, 256.6, 243, 1.5]]) { box(CW, a, 8.4, b, c, 8.4 + y, d); box(ST, a + 0.3, 8.4 + y, b + 0.3, c - 0.3, 8.4 + y + 0.25, d - 0.3); }
      void CU; void DK;
    },
    porte() { // Union Club porte-cochere on Grant St (DD33 + top-down): piers x 300..307.8, z 254..261, canopy back to the club wall at x 296.3; 4 brick piers (1.2 m, stone bases/caps) to 3.1 m, brick attic with stone bands and lettering, east gable to 8.3 m, slate roof, dark recessed glass entry, skylight on the low wing
      const x0 = 300.0, x1 = 307.8, xa = 296.3, z0 = 254.0, z1 = 261.0, zc = 257.5, yA = 5.7, yP = 8.3;
      for (const px of [x0, x1 - 1.0]) for (const pz of [z0, z1 - 1.0]) { box(CW, px - 0.1, 0, pz - 0.1, px + 1.1, 3.1, pz + 1.1); box(CS, px - 0.18, 0, pz - 0.18, px + 1.18, 0.5, pz + 1.18); box(CS, px - 0.2, 2.72, pz - 0.2, px + 1.2, 2.95, pz + 1.2); box(CS, px - 0.14, 2.95, pz - 0.14, px + 1.14, 3.1, pz + 1.14); } // 4 brick piers with stone bases and caps
      box(CW, xa, 3.1, z0, x1, yA, z1); box(CS, xa, 3.1, z0 - 0.08, x1 + 0.08, 3.42, z1 + 0.08); box(CS, xa, 4.55, z0 - 0.06, x1 + 0.06, 4.72, z1 + 0.06); box(CS, xa, 5.45, z0 - 0.15, x1 + 0.15, yA, z1 + 0.15); // deep canopy attic, from the club wall to Grant St
      DK.q([xa + 0.05, 3.08, z0 + 0.2], [x1 - 0.2, 3.08, z0 + 0.2], [x1 - 0.2, 3.08, z1 - 0.2], [xa + 0.05, 3.08, z1 - 0.2]); // ceiling
      for (const x of [xa, x1]) { tri(CW, [x, yA, z0], [x, yA, z1], [x, yP, zc], tint()); for (const s of [-1, 1]) { const ze = s < 0 ? z0 - 0.15 : z1 + 0.15; CS.q([x + (x === x1 ? 0.12 : -0.12), yA, ze], [x + (x === x1 ? 0.12 : -0.12), yP + 0.12, zc], [x + (x === x1 ? -0.3 : 0.3), yP + 0.12, zc], [x + (x === x1 ? -0.3 : 0.3), yA, ze]); } }
      for (const s of [-1, 1]) { const ze = s < 0 ? z0 - 0.35 : z1 + 0.35; SL.q([xa - 0.1, yA - 0.05, ze], [x1 + 0.1, yA - 0.05, ze], [x1 + 0.1, yP, zc], [xa - 0.1, yP, zc], null, [[0, 0], [11.7, 0], [11.7, 4.4], [0, 4.4]]); }
      box(CS, x1 + 0.02, 7.1, zc - 0.45, x1 + 0.14, 7.25, zc + 0.45); // little stone band in the gable
      for (const [za, zb] of [[z0 - 0.37, z0 - 0.1], [z1 + 0.1, z1 + 0.37]]) box(CS, xa - 0.12, yA - 0.11, za, x1 + 0.12, yA - 0.05, zb); // eave soffits under the slate overhang
      // link canopy to the club doors and glass entrance on the low east block
      box(CS, 296.3, 3.4, 254.3, x0, 3.85, 261.2); for (const z of [254.6, 260.9]) box(ST, 299.6, 0, z - 0.08, 299.75, 3.4, z + 0.08);
      PL.q([296.34, 0, 260.7], [296.34, 0, 254.3], [296.34, 3.06, 254.3], [296.34, 3.06, 260.7]); for (let i = 0; i < 4; i++) GL.q([296.38, 0.05, 259.5 - i * 1.02], [296.38, 0.05, 258.56 - i * 1.02], [296.38, 2.8, 258.56 - i * 1.02], [296.38, 2.8, 259.5 - i * 1.02], [0.16, 0.2, 0.22]); // dark recessed entry, glass doors
      for (let i = 0; i <= 4; i++) box(ST, 296.36, 0, 259.53 - i * 1.02 - 0.04, 296.44, 2.85, 259.53 - i * 1.02 + 0.04); box(ST, 296.36, 2.8, 255.4, 296.44, 2.88, 259.6);
      { // skylight on the low east wing's slate roof, south of the porte-cochere (DD33): a framed 5-pane strip on the east slope
        const sl = (t, z) => [296.75 - t * 2.45, 4.6 + t * 2.0, z], nO = (p, o) => [p[0] + 0.632 * o, p[1] + 0.775 * o, p[2]];
        const t0 = 0.3, t1 = 0.86, za = 244.2, zb = 250.6; PL.q(nO(sl(t0, za), 0.06), nO(sl(t1, za), 0.06), nO(sl(t1, zb), 0.06), nO(sl(t0, zb), 0.06));
        for (const [ta, tb, zz0, zz1] of [[t0, t0 + 0.04, za, zb], [t1 - 0.04, t1, za, zb]]) ST.q(nO(sl(ta, zz0), 0.12), nO(sl(tb, zz0), 0.12), nO(sl(tb, zz1), 0.12), nO(sl(ta, zz1), 0.12));
        for (let k = 0; k < 5; k++) { const zz0 = za + 0.12 + k * 1.26, zz1 = zz0 + 1.14; GL.q(nO(sl(t0 + 0.05, zz0), 0.1), nO(sl(t1 - 0.05, zz0), 0.1), nO(sl(t1 - 0.05, zz1), 0.1), nO(sl(t0 + 0.05, zz1), 0.1), glassCol()); }
      }
      // concrete planter wall on the Grant St kerb with end posts
      box(CS, 309.2, 0, 251.5, 309.75, 0.85, 263.5); for (const z of [251.2, 263.8]) box(CS, 309.15, 0, z - 0.28, 309.8, 1.25, z + 0.28);
    },
    props(g) {
      const lamp = new MeshStandardMaterial({ color: 0xfff6e4, emissive: 0xffe9c0, emissiveIntensity: 0.35, roughness: 0.3 }), dark = new MeshStandardMaterial({ color: 0x151515, roughness: 0.55, metalness: 0.4 });
      const bins = new Map(), sbins = new Map(); let tgt = bins; // one merged mesh per material (draw budget); sbins = ground-standing site props, draped on the terrain in build()
      const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = geo.index ? geo.toNonIndexed() : geo.clone(); if (rx || ry || rz) q.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz))); q.translate(x, y, z); if (!tgt.has(mat)) tgt.set(mat, []); tgt.get(mat).push(q); };
      // three-globe cast-iron lamps on the step pedestals (tour photo / DD02): fluted post, cross arm, two side globes, top globe
      const post = new CylinderGeometry(0.07, 0.11, 2.9, 10).translate(0, 1.45, 0), base = new CylinderGeometry(0.2, 0.25, 0.35, 10).translate(0, 0.17, 0), arm = new BoxGeometry(0.95, 0.06, 0.06).translate(0, 2.35, 0);
      const g1 = new SphereGeometry(0.27, 14, 10), g2 = new SphereGeometry(0.2, 12, 8), cup = new CylinderGeometry(0.1, 0.06, 0.18, 8);
      for (const [x, z] of [[247.25, 308.9], [254.65, 308.9]]) { add(base, dark, x, 1.75, z); add(post, dark, x, 1.75, z); add(arm, dark, x, 1.75, z); add(g1, lamp, x, 4.97, z); add(cup, dark, x, 4.67, z); add(arm, dark, x, 1.75, z, 0, Math.PI / 2, 0); for (const s of [-1, 1]) { add(g2, lamp, x + s * 0.45, 4.34, z); add(cup, dark, x + s * 0.45, 4.12, z); add(g2, lamp, x, 4.34, z + s * 0.45); add(cup, dark, x, 4.12, z + s * 0.45); } } // alt/dorms-north: 5-globe candelabra (photo 03)
      const pole = new CylinderGeometry(0.05, 0.08, 4.2, 8).translate(0, 2.1, 0), glob = new SphereGeometry(0.2, 10, 8).translate(0, 4.4, 0), cone = new ConeGeometry(0.2, 0.3, 8).translate(0, 4.7, 0);
      for (const [x, z, sp] of [[236, 303.2, 1], [210, 303.2, 1], [309.6, 249.0], [309.6, 266.5]]) { tgt = sp ? sbins : bins; for (const [geo, mat] of [[pole, dark], [glob, lamp], [cone, dark]]) add(geo, mat, x, 0, z); } tgt = bins;
      // porte-cochere flags (DD33): Purdue (south), United States (centre, above the gable), Indiana (north), on poles leaning out from the east face
      const fm = new MeshStandardMaterial({ map: flagsTexture(), side: DoubleSide, roughness: 0.8 }), steel = new MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.8, roughness: 0.3 });
      for (const [z, y0, len, row, lean] of [[254.5, 3.9, 4.6, 2, -0.22], [257.5, 4.4, 5.6, 0, 0], [260.5, 3.9, 4.6, 1, 0.22]]) {
        const tip = new Vector3(0, len, 0).applyEuler(new Euler(lean, 0, -0.16)); add(new CylinderGeometry(0.03, 0.04, len, 6).translate(0, len / 2, 0), steel, 308.0, y0, z, lean, 0, -0.16);
        const fg = new PlaneGeometry(1.5, 0.95), uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (2 - row) / 3 + uv.getY(i) / 3); fg.translate(0.78, -0.5, 0);
        add(fg, fm, 308.0 + tip.x + 0.02, y0 + tip.y - 0.05, z + tip.z, 0, z < 257 ? Math.PI / 2 + 0.5 : z > 258 ? Math.PI / 2 - 0.5 : Math.PI / 2 + 0.1, 0);
      }
      add(new PlaneGeometry(6.6, 0.66), new MeshStandardMaterial({ map: lettersTexture(), transparent: true, alphaTest: 0.3, roughness: 0.6, metalness: 0.3 }), 307.86, 4.0, 257.5, 0, Math.PI / 2, 0);
      // black iron railings along the Grant St drive either side of the porte-cochere (DD33): posts with ball finials, two rails, pickets
      for (const [za, zb] of [[248.8, 253.6], [261.4, 266.2]]) { const x = 308.5, L = zb - za; add(new BoxGeometry(0.05, 0.05, L), dark, x, 1.0, (za + zb) / 2); add(new BoxGeometry(0.04, 0.04, L), dark, x, 0.18, (za + zb) / 2);
        for (let z = za; z <= zb + 0.01; z += L / 4) { add(new BoxGeometry(0.08, 1.1, 0.08), dark, x, 0.55, z); add(new SphereGeometry(0.06, 8, 6), dark, x, 1.16, z); }
        for (let z = za + 0.14; z < zb - 0.07; z += 0.14) add(new BoxGeometry(0.02, 0.82, 0.02), dark, x, 0.59, z); }
      // black handrails down the entrance flights (DD02): posts + sloped rail
      for (const x of [248.4, 253.5]) { const z0 = 304.8, z1 = 309.2, y0 = 1.0, y1 = 0.17, L = Math.hypot(z1 - z0, y0 - y1); add(new BoxGeometry(0.05, 0.05, L), dark, x, (y0 + y1) / 2 + 0.9, (z0 + z1) / 2, Math.atan2(y0 - y1, z1 - z0), 0, 0); for (let k = 0; k <= 3; k++) { const t = k / 3, y = y0 + (y1 - y0) * t; add(new BoxGeometry(0.04, 0.9, 0.04), dark, x, y + 0.45, z0 + (z1 - z0) * t); } }
      // ----- alt/dorms-north: terrace furniture, pergola, shrubs, bollards, bins (all site props) -----
      tgt = sbins;
      const leaf = M.hedge, metal = new MeshStandardMaterial({ color: 0x1d1f1e, roughness: 0.5, metalness: 0.5 }), canvas = new MeshStandardMaterial({ color: 0xd2bf98, roughness: 0.9, side: DoubleSide }), binm = new MeshStandardMaterial({ color: 0x23302a, roughness: 0.6 });
      const blob = (() => { const g0 = new IcosahedronGeometry(1, 1).toNonIndexed(), p = g0.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.16 * Math.sin(x * 5.1 + z * 3.7) * Math.cos(y * 4.3 + x * 2.2); p.setXYZ(i, x * n, y * n, z * n); } g0.computeVertexNormals(); return g0; })();
      const shrub = (x, z, r, y0, sy = 0.72) => { const q = blob.clone(); q.scale(r, r * sy, r); q.rotateY(x * 1.7 + z); q.translate(x, y0 + r * sy * 0.8, z); if (!tgt.has(leaf)) tgt.set(leaf, []); tgt.get(leaf).push(q); };
      for (const [x, z, r, y0] of shrubs) shrub(x, z, r, y0);
      // black steel pergola with vine-clad columns along front-high (photo 07: x 227..244, posts 4.6 m out from the wall)
      const zp = 306.2, px = [227.6, 230.3, 233.0, 235.7, 238.4, 241.1, 243.6];
      for (const x of px) { add(new BoxGeometry(0.62, 3.3, 0.62), leaf, x, 1.65, zp); add(new BoxGeometry(0.1, 0.2, 4.7), metal, x, 3.5, zp - 2.3); shrub(x, zp, 0.55, 2.7, 1.0); shrub(x + 0.1, zp - 0.1, 0.5, 0.05, 1.3); }
      add(new BoxGeometry(px[px.length - 1] - px[0] + 0.6, 0.22, 0.14), metal, (px[0] + px[px.length - 1]) / 2, 3.42, zp);
      for (let x = 228.9; x < 243; x += 0.9) add(new BoxGeometry(0.05, 0.08, 4.6), metal, x, 3.64, zp - 2.3);
      // café tables (round tops, pedestal, chairs) on the terrace and the SE plaza; umbrellas out in the open
      const top = new CylinderGeometry(0.42, 0.42, 0.04, 14), stem = new CylinderGeometry(0.04, 0.04, 0.72, 6), foot = new CylinderGeometry(0.28, 0.3, 0.04, 10), seat = new BoxGeometry(0.44, 0.04, 0.44), back = new BoxGeometry(0.44, 0.42, 0.04), leg = new BoxGeometry(0.03, 0.45, 0.03);
      const umb = new ConeGeometry(1.45, 0.5, 8, 1, true), upole = new CylinderGeometry(0.025, 0.025, 2.5, 6);
      const table = (x, z, um, y0 = 0.06) => { add(top, metal, x, y0 + 0.74, z); add(stem, metal, x, y0 + 0.38, z); add(foot, metal, x, y0 + 0.02, z);
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + x, cx = x + Math.cos(a) * 0.72, cz = z + Math.sin(a) * 0.72; add(seat, metal, cx, y0 + 0.45, cz, 0, -a, 0); add(back, metal, cx + Math.cos(a) * 0.22, y0 + 0.68, cz + Math.sin(a) * 0.22, 0, Math.PI / 2 - a, 0); for (const [lx, lz] of [[-0.18, -0.18], [0.18, 0.18], [-0.18, 0.18], [0.18, -0.18]]) add(leg, metal, cx + lx, y0 + 0.22, cz + lz); }
        if (um) { add(upole, metal, x, y0 + 1.25, z); add(umb, canvas, x, y0 + 2.45, z); } };
      for (const [x, z] of [[229.2, 303.9], [232.4, 304.3], [239.4, 303.9], [242.2, 304.4]]) table(x, z, false);
      for (const [x, z] of [[264.5, 303.6], [269.8, 304.6], [286.2, 304.2], [291.6, 303.4], [277.5, 305.6]]) table(x, z, true);
      for (const [x, z] of [[218, 195.4], [228.5, 194.6], [238.6, 195.6]]) table(x, z, true);
      // bollards round the north court (photo 08) and bins by the porch door
      const stoneM = new MeshStandardMaterial({ color: 0xc9bc9f, roughness: 0.85 }), boll = new CylinderGeometry(0.2, 0.2, 0.85, 10), bcap = new CylinderGeometry(0.24, 0.24, 0.12, 10), pot = new CylinderGeometry(0.55, 0.42, 0.7, 12); // photo 08: limestone bollards, round planters
      for (let x = 202.4; x < 246.5; x += 3.6) { add(boll, stoneM, x, 0.48, 190.4); add(bcap, stoneM, x, 0.96, 190.4); }
      for (const [x, z] of [[214.5, 197.6], [223.2, 196.8], [233.6, 197.6], [243.4, 196.8]]) { add(pot, stoneM, x, 0.41, z); shrub(x, z, 0.5, 0.7); }
      const bin = new CylinderGeometry(0.3, 0.3, 0.95, 12); for (const [x, z] of [[213.0, 302.5], [213.8, 302.5], [244.9, 307.6]]) add(bin, binm, x, 0.54, z);
      for (const [B, isSite] of [[bins, false], [sbins, true]]) for (const [mat, gs] of B) { const m = new Mesh(mergeGeometries(gs), mat); m.castShadow = mat === dark || mat === steel || mat === metal || mat === leaf; m.receiveShadow = true; g.add(m); if (isSite) site.push(m); }
      void Color; void FL;
    },
  };
}
