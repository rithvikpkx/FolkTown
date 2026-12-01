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
// LOD: near (windows, dormers, stone detail, props, interiors) / far (> FAR m: one textured quad per wall); roofs, tower and porte-cochere masses always drawn.
// Walk-in (Flagship #2, reference/hifi-v2/interiors/union/layout-spec.md): the massing is a hollow shell (wall colliders only, cut at the portals by HOLES);
//   1st floor at base+1.0 (Great Hall with coffered ceiling + chandeliers + campus model, East/West Main Lounges with fireplaces, concourse, west wing,
//   North Ballroom, east room), Atlas Family Marketplace at base-2.8 (terrain flattened under it) with a stair down from the Great Hall and a walk-out
//   South Terrace; Union Club lobby at grade behind the Grant St porte-cochere. Portals: PMU-S1 (Tudor arch), PMU-W1, PMU-N1, PMU-E1, PMU-S2.
import { BoxGeometry, CanvasTexture, Color, ConeGeometry, MeshBasicMaterial, CylinderGeometry, DoubleSide, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Path, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Shape, ShapeGeometry, SphereGeometry, TextureLoader, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bucket, cap, offset, ring } from '../facades.js';
import { createInterior } from './lib/interior-kit.js';
import { clearArchGlassMaterial, parallaxGlassMaterial } from './lib/glass.js';

const BASE = import.meta.env.BASE_URL + 'campus/hotspots/union/';
const FAR = 140, EAVE = 8.2, RIDGE = 13.2, DEP = 5.2, OH = 0.4, SLOPE = (RIDGE - EAVE + 0.3) / (DEP + OH);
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
  { id: 'front-low', x0: 201.2, z0: 297, x1: 226.5, z1: 301.6, h: 3.6, omit: [0, -1], style: 'pavilion' },
  { id: 'front-high', x0: 226.5, z0: 297, x1: 243.8, z1: 301.6, h: 7.6, omit: [0, -1], rows: 'arcade' },
  { id: 'tower', x0: 243.8, z0: 286, x1: 258, z1: 301.5, h: 21.5, omit: null, style: 'tower' },
  { id: 'se-bay-2', x0: 273.7, z0: 296.5, x1: 283.4, z1: 301.4, h: 4.6, omit: [0, -1] },
];
const TOWER = { x0: 243.8, z0: 286, x1: 258, z1: 301.5, yt: 21.5 }, TBELTS = [16.25, 17.45, 18.65, 19.85];
// hollow shell: massing wall faces (axis-aligned) lying inside one of these boxes [x0, x1, z0, z1, y0, y1] (y = metres above the PMU base) are cut away
// (drawing + collider): the portals and the faces that would otherwise stand inside the walk-in rooms
const HOLES = [
  [249.0, 252.9, 301.2, 301.8, 0.9, 5.8], // PMU-S1 Tudor-arch doorway through the tower's south face
  [243.6, 244.0, 286, 297, -1, 13.2], [257.8, 258.2, 286, 297, -1, 13.2], [243.8, 258, 285.8, 286.2, -1, 13.2], // tower faces inside the Great Hall
  [201.0, 201.4, 234, 246.5, -1, 13.2], [210.3, 210.7, 234, 246.5, -1, 13.2], [201.2, 210.5, 233.8, 234.2, -1, 13.2], [201.2, 210.5, 246.3, 246.7, -1, 13.2], // west pavilion <-> west wing
  [210, 215.5, 202.0, 202.4, -1, 8.2], [210.9, 214.6, 196.8, 197.2, -1, 3.0], // north bay into the west wing, PMU-N1
  [196.3, 196.7, 238.55, 241.95, 0.9, 5.15], // PMU-W1
  [296.1, 296.5, 255.5, 259.5, -1, 3.0], [276, 281.6, 263.6, 264.0, -1, 4.4], [287.7, 288.1, 252, 262, -1, 3.4], // PMU-E1 (Union Club lobby), lobby -> PMU stair, lobby A/B
  [226.5, 243.8, 296.8, 297.2, -1, 7.6], [243.8, 258, 296.8, 297.2, -1, 30], // front-high alcove into the East Lounge; Great Hall south wall (rebuilt as an interior wall)
  [208, 223, 301.4, 301.8, -4, 0.0], // marketplace walk-out (PMU-S2) below the front-low bay
];
// walk-in rooms [x0, z0, x1, z1, y0, y1] (base-relative): windows looking into them get clear glass (and no dark backing plate)
const ROOMS = [
  [201.6, 278, 226.5, 296.8, 1, 7], [226.9, 278, 241, 297, 1, 6.6], [226.9, 297, 243.4, 301.2, 1, 6.6], [241, 276.7, 261, 297, 1, 10.2], [245.2, 297, 256.6, 301.5, 1, 6],
  [201.6, 271.5, 246.1, 278, 1, 5.5], [201.6, 202.6, 216, 271.5, 1, 5.6], [196.9, 234.4, 201.6, 246.1, 1, 7], [216, 202.6, 252.7, 220.1, 1, 7.6], [261, 276.7, 296.1, 296.6, 1, 7],
  [271.3, 263.8, 286.7, 276.7, 1, 6], [288.3, 250, 295.9, 263.6, 0, 3.6], [271.3, 250, 287.5, 263.4, 0, 3.4], [205.3, 250.3, 240.7, 296.8, -2.8, 0.7],
];
const inRoom = (x, y, z) => ROOMS.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3] && y > r[4] && y < r[5]);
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
    g.fillStyle = `rgb(${(v + 4) * w | 0},${v * 0.92 * w | 0},${(v + 2 + rnd() * 6) * w | 0})`; g.fillRect(x + 1.5, r * 51.2 + 1, 73, 47);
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
function membraneTexture(base, lo, hi) { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? lo : hi},.12)`; g.fillRect(rnd() * 128, rnd() * 128, 5 + rnd() * 18, 3 + rnd() * 10); } for (let x = 0; x < 128; x += 16) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(x, 0, 1, 128); } return tx(c); }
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
    flat: std({ map: membraneTexture('#b3b2ac', '140,140,138', '205,205,200'), roughness: 0.95 }), flatd: std({ map: membraneTexture('#4a4d52', '20,22,24', '95,98,102'), roughness: 0.95 }),
    dark: std({ color: 0x3a332d, roughness: 0.75 }), frame: std({ color: 0xd8cfb8, roughness: 0.55 }), wood: std({ color: 0x4a3324, roughness: 0.6 }), deck: std({ color: 0x9c7650, roughness: 0.9 }),
    plate: std({ color: 0x2b3640, roughness: 0.6, metalness: 0.3 }), steel: std({ color: 0x777a7e, roughness: 0.4, metalness: 0.7 }), copper: std({ color: 0x5f8c78, roughness: 0.6, metalness: 0.4 }),
    glass: std({ vertexColors: true, color: 0xffffff, roughness: 0.05, metalness: 0.4, envMapIntensity: 0.9 }),
    putty: std({ color: 0xb8ad99, roughness: 0.55 }), bsteel: std({ color: 0x18191b, roughness: 0.5, metalness: 0.55 }), // style sheet: warm putty-taupe door leaves; black steel pergolas
    gclear: clearArchGlassMaterial(), gpar: parallaxGlassMaterial({ room: [3.4, 3.1, 5.5], seed: 7, lit: 0.5 }), // walk-in rooms / hotel wings
  };
}
function quarryTexture() { // 0.3 m red quarry tiles with slate-grey corner diamonds (PMU halls), 1.2 m repeat
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#5e5852'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 0.82 + rnd() * 0.3; g.fillStyle = `rgb(${143 * v | 0},${81 * v | 0},${61 * v | 0})`; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
  g.fillStyle = '#4f5255'; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { g.beginPath(); g.moveTo(i * 64, j * 64 - 11); g.lineTo(i * 64 + 11, j * 64); g.lineTo(i * 64, j * 64 + 11); g.lineTo(i * 64 - 11, j * 64); g.fill(); }
  const t = tx(c); t.repeat.set(1 / 1.2, 1 / 1.2); return t;
}
function terrazzoTexture() { // pale terrazzo with grey/ochre chips (Marketplace), 1 m repeat
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#cbc4b6'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { const k = rnd(); g.fillStyle = k < 0.4 ? 'rgba(90,88,84,.55)' : k < 0.7 ? 'rgba(160,120,70,.45)' : k < 0.85 ? 'rgba(240,236,228,.7)' : 'rgba(40,40,42,.5)'; const s = 1 + rnd() * 3; g.fillRect(rnd() * 256, rnd() * 256, s, s * (0.6 + rnd() * 0.8)); }
  return tx(c);
}
function interiorMaterials() { // shared palette for the walk-in floors (interior-kit keys + extras)
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const load = (m, url, rep) => new TextureLoader().load(url, (t) => { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; m.map = t; m.needsUpdate = true; });
  const plaster = std({ color: 0xe6dccb, roughness: 0.92 }), stone = std({ color: 0xe8dcc4, roughness: 0.8 }), quarry = std({ map: quarryTexture(), roughness: 0.6 });
  load(stone, BASE + 'limestone-buff.jpg', 0.5);
  const concrete = std({ color: 0x9c9992, roughness: 0.85 }); load(concrete, import.meta.env.BASE_URL + 'campus/walk/concrete-albedo.jpg', 0.25);
  const M = {
    plaster, stone, quarry, concrete, terrazzo: std({ map: terrazzoTexture(), roughness: 0.35 }),
    oak: std({ color: 0x4a3222, roughness: 0.55 }), parquet: std({ color: 0x6b4a30, roughness: 0.5 }), coffer: std({ color: 0x7a2621, roughness: 0.8 }), gold: std({ color: 0xc89b3c, roughness: 0.4, metalness: 0.6 }),
    fascia: std({ color: 0x28282b, roughness: 0.5 }), steel: std({ color: 0x18191b, roughness: 0.5, metalness: 0.55 }), fabric: std({ color: 0x6a2420, roughness: 0.95 }), brass: std({ color: 0xb08d57, roughness: 0.35, metalness: 0.8 }),
    green: std({ color: 0x4f7a3a, roughness: 0.9 }), brick: std({ color: 0x8c4c3c, roughness: 0.9 }), carpet: std({ color: 0x5a2a2a, roughness: 0.98 }), dark: std({ color: 0x1d1a18, roughness: 0.8 }),
    light: new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 2.4, roughness: 0.4 }), glass: clearArchGlassMaterial(),
  };
  M.kit = { wall: plaster, trim: stone, floor: quarry, ceiling: plaster, wood: M.oak, fabric: M.fabric, steel: M.steel, metal: M.brass, dark: M.dark, light: M.light, glass: M.glass, carpet: M.carpet, gold: M.gold };
  return M;
}

export async function build(G, zone) {
  // terrain-aware: the whole module sits on the PMU footprint base BY; the pad is levelled to BY and the Marketplace / South Terrace dug down to BY - 2.8
  const T = G && G.terrain, BY = T && T.footprintBaseY ? T.footprintBaseY(FP) : 0;
  const rp = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  if (T && T.flattenPoly) {
    T.flattenPoly(rp(189.5, 152.5, 310.5, 321.5), BY, 3);
    T.flattenPoly(rp(203.5, 248.5, 242.5, 299.2), BY - 2.8, 0.01); // Atlas Family Marketplace
    T.flattenPoly(rp(206.5, 299, 224.5, 308.2), BY - 2.8, 0.01); // South Terrace (walk-out)
  }
  const M = materials(), buckets = new Map(), FB = []; // FB: world collider boxes of the shell walls
  const bk = (k, mat, colored, sx = 1, sy = 1) => { if (!buckets.has(k)) { const b = new Bucket(mat, colored); b.sx = sx; b.sy = sy; buckets.set(k, b); } return buckets.get(k); };
  const W = bk('brick', M.brick, true, 1 / 3.6, 1 / 3.6), S = bk('stone', M.stone, false, 0.5, 0.5), SL = bk('slate', M.slate), FL = bk('flat', M.flat, false, 0.25, 0.25), CS = bk('cstone', M.stone, false, 0.5, 0.5),
    DK = bk('dark', M.dark), FR = bk('frame', M.frame), PL = bk('plate', M.plate), GL = bk('glass', M.glass, true), WD = bk('wood', M.wood), ST = bk('steel', M.steel), CU = bk('copper', M.copper), FW = bk('far', M.far), CW = bk('cbrick', M.brick, true, 1 / 3.6, 1 / 3.6),
    FD = bk('flatd', M.flatd, false, 0.25, 0.25), HG = bk('hedge', M.hedge), DE = bk('deck', M.deck), SC = bk('slatec', M.slatec),
    GC = bk('gclear', M.gclear, false), GP = bk('gpar', M.gpar, false), PT = bk('putty', M.putty), BS = bk('bsteel', M.bsteel);
  const ROOT = new Set(['slate', 'slatec', 'flat', 'flatd', 'cstone', 'cbrick', 'copper']), far = new Group(), near = new Group(), root = new Group(), rect = [];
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
    // HOLES crossing this face -> [u0, u1, y0, y1]
    const hs = [], alongX = Math.abs(uz) < 1e-6, alongZ = Math.abs(ux) < 1e-6;
    if (alongX || alongZ) for (const h of HOLES) {
      const c = alongX ? a[1] : a[0], [p0, p1, q0, q1] = alongX ? [h[2], h[3], h[0], h[1]] : [h[0], h[1], h[2], h[3]], s0 = alongX ? a[0] : a[1], dir = alongX ? ux : uz;
      if (c <= p0 + 0.01 || c >= p1 - 0.01) continue;
      const v0 = (q0 - s0) * dir, v1 = (q1 - s0) * dir, u0 = Math.max(0, Math.min(v0, v1)), u1 = Math.min(L, Math.max(v0, v1));
      if (u1 - u0 > 0.05) hs.push([u0, u1, h[4], h[5]]);
    }
    const cut = (u0, y0, u1, y1, emit, k = 0) => { // rectangle minus holes -> emit(u0, y0, u1, y1) pieces
      if (u1 - u0 <= 0.02 || y1 - y0 <= 0.02) return;
      for (; k < hs.length; k++) {
        const h = hs[k]; if (!(h[0] < u1 && h[1] > u0 && h[2] < y1 && h[3] > y0)) continue;
        const a0 = Math.max(u0, h[0]), a1 = Math.min(u1, h[1]);
        cut(u0, y0, a0, y1, emit, k + 1); cut(a1, y0, u1, y1, emit, k + 1); cut(a0, y0, a1, Math.max(y0, h[2]), emit, k + 1); cut(a0, Math.min(y1, h[3]), a1, y1, emit, k + 1);
        return;
      }
      emit(u0, y0, u1, y1);
    };
    const free = (y0, y1) => { let iv = [[0, L]]; for (const h of hs) if (h[2] < y1 && h[3] > y0) iv = iv.flatMap(([p, q]) => (h[1] <= p || h[0] >= q ? [[p, q]] : [[p, Math.max(p, h[0])], [Math.min(q, h[1]), q]].filter(([x, y]) => y - x > 0.02))); return iv; };
    const wall = (u0, y0, u1, y1, o = 0) => cut(u0, y0, u1, y1, (p, q, r, s) => face(st.stoneWalls ? S : W, p, q, r, s, o, tint()));
    // collider: the wall 0.3 m thick inward, minus the holes (world boxes)
    cut(0, -0.6, L, top, (u0, y0, u1, y1) => { const p = P(u0, 0, 0), q = P(u1, 0, -0.3); FB.push({ min: [Math.min(p[0], q[0]), BY + y0, Math.min(p[2], q[2])], max: [Math.max(p[0], q[0]), BY + y1, Math.max(p[2], q[2])], surface: 'concrete' }); });
    const bar = (B, u0, y0, u1, y1, o, d) => {
      face(B, u0, y0, u1, y1, o + d);
      B.q(P(u0, y0, o), P(u0, y1, o), P(u0, y1, o + d), P(u0, y0, o + d)); B.q(P(u1, y0, o + d), P(u1, y1, o + d), P(u1, y1, o), P(u1, y0, o)); B.q(P(u0, y1, o + d), P(u1, y1, o + d), P(u1, y1, o), P(u0, y1, o));
    };
    const H = top - base, SB = st.stone || S;
    FW.q(P(0, base, 0), P(0, top, 0), P(L, top, 0), P(L, base, 0), null, [[0, 0], [0, H / 9], [L / 37, H / 9], [L / 37, 0]]); // far LOD: the rectified north-wing photo (37 x 9 m) on every face
    // plinth, belt course, cornice
    if (!st.noPlinth) for (const [p, q] of free(base, base + 0.6)) { face(S, p, base, q, base + 0.6, 0.07); S.q(P(p, base + 0.6, 0.07), P(q, base + 0.6, 0.07), P(q, base + 0.6, 0), P(p, base + 0.6, 0)); }
    for (const by of st.belts || []) for (const [p, q] of free(by - 0.15, by + 0.15)) { face(S, p, by - 0.15, q, by + 0.15, 0.1); S.q(P(p, by + 0.15, 0.1), P(q, by + 0.15, 0.1), P(q, by + 0.15, 0), P(p, by + 0.15, 0)); S.q(P(p, by - 0.15, 0), P(q, by - 0.15, 0), P(q, by - 0.15, 0.1), P(p, by - 0.15, 0.1)); }
    if (st.cornice !== false) for (const [p, q] of free(top - 0.45, top - 0.1)) { // stone cornice + coping (roof bays) or eave band (under the slate)
      face(CS, p, top - 0.45, q, top - 0.1, 0.18); CS.q(P(p, top - 0.1, 0.18), P(q, top - 0.1, 0.18), P(q, top - 0.1, 0), P(p, top - 0.1, 0)); CS.q(P(p, top - 0.45, 0), P(q, top - 0.45, 0), P(q, top - 0.45, 0.18), P(p, top - 0.45, 0.18));
    }
    // frame + glass: openings are {u0,u1,ya,yb,cols,rows,arch,tr (transom y)}; glass looking into a walk-in room is clear (no backing plate), hotel floors parallax
    const lights = (w, o) => {
      const { u0, u1, ya, yb } = w, cols = w.cols || 2, rows = w.rows || 3, spring = w.arch ? yb - (u1 - u0) / 2 : yb, gw = (u1 - u0) / cols, gh = (spring - ya) / rows, uc = (u0 + u1) / 2, r = (u1 - u0) / 2;
      const pin = P(uc, ya + 0.4, -1.2), G = inRoom(pin[0], pin[1], pin[2]) ? GC : st.club && ya >= 3 ? GP : GL;
      if (G === GL) face(PL, u0, ya, u1, spring, o);
      for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) face(G, u0 + c * gw + 0.04, ya + q * gh + 0.04, u0 + (c + 1) * gw - 0.04, ya + (q + 1) * gh - 0.04, o + 0.03, glassCol());
      for (let c = 1; c < cols; c++) bar(FR, u0 + c * gw - 0.04, ya, u0 + c * gw + 0.04, w.arch ? yb - 0.05 : spring, o, 0.11);
      for (let q = 1; q < rows; q++) bar(FR, u0, ya + q * gh - 0.035, u1, ya + q * gh + 0.035, o, 0.09);
      if (w.arch) { // semicircular head: dark plate fan + glass fan, ring of stone
        const N = 8; let prev = [uc - r, spring];
        for (let i = 1; i <= N; i++) {
          const th = Math.PI - (i * Math.PI) / N, cur = [uc + r * Math.cos(th), spring + r * Math.sin(th)];
          if (G === GL) PL.q(P(prev[0], prev[1], o), P(uc, spring, o), P(uc, spring, o), P(cur[0], cur[1], o));
          tri(G, P(prev[0] * 0.96 + uc * 0.04, prev[1] * 0.96 + spring * 0.04, o + 0.03), P(uc, spring + 0.02, o + 0.03), P(cur[0] * 0.96 + uc * 0.04, cur[1] * 0.96 + spring * 0.04, o + 0.03), glassCol());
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
    const blocked = (w) => hs.some((h) => h[0] < w.u1 + 0.3 && h[1] > w.u0 - 0.3 && h[2] < w.yb && h[3] > w.ya);
    if (!rows.length || L < 2.4) { wall(0, base, L, top); }
    else {
      let prev = base;
      for (const row of rows) {
        const ws = row.wins.filter((w) => w.u0 >= 0.5 && w.u1 <= L - 0.5).sort((p, q) => p.u0 - q.u0);
        wall(0, prev, L, row.ya); let cur = 0;
        for (const w of ws) { if (w.u0 < cur) continue; const o = { ya: row.ya, yb: row.yb, ...w }; if (blocked(o)) continue; wall(cur, row.ya, w.u0, row.yb); cur = w.u1; wall(w.u0, row.ya, w.u1, o.ya); wall(w.u0, o.yb, w.u1, row.yb); opening(o); }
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
    punched: (L, b, t) => [pitchRow(L, 3.6, 1.5, b + 1.0, b + 3.4, { cols: 2, rows: 3 }), pitchRow(L, 3.6, 1.5, b + 5.3, b + 7.5, { cols: 2, rows: 3 })],
    arcade: (L, b, t) => [pitchRow(L, 3.6, 1.5, b + 1.2, b + 4.4, { cols: 2, rows: 3, arch: true }), pitchRow(L, 3.6, 1.5, b + 5.4, b + 7.6, { cols: 2, rows: 3 })],
    pavilion: (L, b, t) => [pitchRow(L, 3.2, 1.2, b + 1.1, Math.min(b + 2.9, t - 0.9), { cols: 2, rows: 2 })],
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
  // (no closed floor caps: the shell is hollow; the walk-in floors are interior-kit slabs)
  // brick infill above the slate where the hall / pavilion holes reach the plateau (the slate rises 7.9 -> 13.2 over 5.6 m from the wall line)
  for (const x of [243.8, 258]) tri(CW, [x, 8.0, 297], [x, 13.2, 291.8], [x, 13.2, 297], tint());
  for (const z of [234, 246.5]) tri(CW, [201.2, 8.0, z], [206.4, 13.2, z], [201.2, 13.2, z], tint());

  // ----- main-body walls -----
  R.forEach((a, i) => {
    const b = R[(i + 1) % R.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = dz / L;
    // measured layouts on every face: the north wing's 3-light hall windows (long faces) or the east gable's arched triple + pairs (east and short faces)
    const east = nx > 0.9 && a[0] > 290, hall = !east && L >= 20, style = hall ? 'hall' : 'east';
    facade(a, b, 0, EAVE, { rows: hall ? STYLES.hall : east ? EASTROWS : PAIRS, belts: hall ? [6.6] : [], dormers: true, dormerPitch: 13.1 });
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
      facade(a, b, 0, bay.h, { rows, belts: isTower ? TBELTS : bay.h > 10 ? [8.4] : bay.h >= 8 && L >= 20 ? [6.6] : [], cornice: true, stoneWalls: bay.walls === 'stone' });
    });
    cap(FL, Rb, bay.h);
    if (!isTower) for (let i = 0; i < Rb.length; i++) { const j = (i + 1) % Rb.length; CW.q([Rb[i][0], bay.h, Rb[i][1]], [Rb[i][0], bay.h + 0.6, Rb[i][1]], [Rb[j][0], bay.h + 0.6, Rb[j][1]], [Rb[j][0], bay.h, Rb[j][1]], tint(), [[0, 0], [0, 0.6], [3, 0.6], [3, 0]]); }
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
    rectWalls(c.x0, c.z0, c.x1, c.z1, c.eave, { rows: floors(...c.fl), belts: c.eave > 12 ? [c.fl[1] + c.fl[2] - 0.2] : [], club: true }, c.omit);
    hip(c.x0, c.z0, c.x1, c.z1, c.eave, c.top, c.ins);
    coverage.push([c.id, `${(c.x1 - c.x0).toFixed(1)} x ${(c.z1 - c.z0).toFixed(1)} eave ${c.eave} top ${c.top}`]);
  }
  for (const [x0, z0, x1, z1, h] of [[274, 189, 283, 195.7, 21.4], [281.7, 168.4, 293.3, 195.5, 6], [290, 225, 296.5, 230.5, 15.2]]) { // stair tower, court fill, penthouse
    const Rb = rectWalls(x0, z0, x1, z1, h, { rows: h > 7 ? floors(Math.floor(h / 3.1) - 1, 0.9, 3.0, 1.6) : STYLES.pavilion, cornice: true, club: true });
    cap(FD, Rb, h); for (let i = 0; i < Rb.length; i++) { const j = (i + 1) % Rb.length; CW.q([Rb[i][0], h, Rb[i][1]], [Rb[i][0], h + 0.5, Rb[i][1]], [Rb[j][0], h + 0.5, Rb[j][1]], [Rb[j][0], h, Rb[j][1]], tint(), [[0, 0], [0, 0.5], [3, 0.5], [3, 0]]); }
  }

  const FEAT = featureBuilders({ bk, S, CS, DK, WD, GL, PL, ST, CU, CW, FL, FR, glassCol, tint, SL, W, FD, HG, DE, GC, PT, BS });
  FEAT.tower(); FEAT.frontispiece(); FEAT.hedge(); FEAT.westPavilion(); FEAT.court(); FEAT.roofStuff(); FEAT.porte(); FEAT.portals();

  // ----- assemble -----
  let tris = 0, trisFar = 0, trisRoot = 0;
  for (const [k, b] of buckets) {
    const m = b.mesh(), n = b.p.length / 9;
    if (M[k] === M.gclear || k === 'gclear') m.renderOrder = 2;
    if (k === 'far') { far.add(m); trisFar += n; } else { (ROOT.has(k) ? root : near).add(m); tris += n; if (ROOT.has(k)) trisRoot += n; }
  }
  const props = new Group(); props.name = 'props'; FEAT.props(props); near.add(props); M.slate.name = 'tile'; /* 'tile' = roof material tools/hotspot-holes.mjs looks for from below */ root.add(near, far);
  root.position.y = BY; // terrain-aware: the shell sits on the footprint base
  // walk-in floors (interior-kit, world y), drawn with the near LOD
  const IN = buildInteriors(BY), inner = new Group(); inner.name = 'union-interiors'; for (const g of IN.groups) inner.add(g);
  // near/far swap driven by the render camera (onBeforeRender), so it works in any scene (G.camera may not exist); far = one textured quad per wall (> FAR m)
  const c = { x: 262, z: 235 }, upd = () => {}, pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, camera) => { const d = Math.hypot(camera.position.x - c.x, camera.position.z - c.z) > FAR + (far.visible ? -10 : 0); near.visible = !d; far.visible = d; inner.visible = !d; };
  far.visible = false; root.add(pump);
  const group = new Group(); group.name = 'union'; group.add(root, inner);
  group.userData.stats = { tris: Math.round(tris), trisFar: Math.round(trisFar), trisRoot: Math.round(trisRoot), farTotal: Math.round(trisRoot + trisFar), trisInterior: IN.tris, lights: IN.lights.length, coverage };
  if (typeof window !== 'undefined') window.__unionTris = group.userData.stats;
  // exterior colliders (world boxes): frontispiece, steps, pedestals, hedge, porte-cochere piers, planter, pavilion canopy + W1 steps, N1 jambs
  const XB = [], xb = (x0, x1, z0, z1, y0, y1, surface = 'concrete') => XB.push({ min: [x0, BY + y0, z0], max: [x1, BY + y1, z1], surface });
  xb(247.3, 248.6, 301.5, 303.7, 0, 11.4); xb(253.3, 254.6, 301.5, 303.7, 0, 11.4); xb(248.6, 249, 301.5, 302.4, 0, 6); xb(252.9, 253.3, 301.5, 302.4, 0, 6);
  xb(247.3, 254.6, 301.5, 304.8, -0.6, 1.0);
  xb(248, 253.9, 304.8, 305.2, -0.6, 0.833); xb(248, 253.9, 305.2, 305.6, -0.6, 0.667); xb(248, 253.9, 305.6, 306, -0.6, 0.5); xb(247.6, 254.3, 306, 308.4, -0.6, 0.5);
  xb(246.4, 255.5, 308.4, 308.8, -0.6, 0.333); xb(246.4, 255.5, 308.8, 309.2, -0.6, 0.167);
  for (const [a, b] of [[247.35, 247.85], [254.05, 254.55]]) { xb(a, b, 303.6, 306, 0, 1.35); xb(a, b, 306, 308.3, 0, 0.95); }
  for (const x of [247.25, 254.65]) xb(x - 0.8, x + 0.8, 308.1, 309.7, 0, 1.8);
  xb(243.2, 260.8, 316.4, 320.6, 0, 0.65, 'grass');
  for (const [x, z] of [[300, 254], [306.8, 254], [300, 260], [306.8, 260]]) xb(x - 0.1, x + 1.1, z - 0.1, z + 1.1, 0, 3.1);
  xb(309.15, 309.8, 250.9, 264.1, 0, 1.25);
  for (const z of [236.5, 244.0]) xb(190.5, 191.1, z - 0.3, z + 0.3, 0, 3.5);
  for (const z of [240.25 - 2.25, 240.25 + 2.25]) xb(196.25, 196.5, z - 0.25, z + 0.25, 0, 6.5);
  [[193.5, 0.2], [194.1, 0.4], [194.7, 0.6], [195.3, 0.8]].forEach(([x, y]) => xb(x, x + 0.6, 238.0, 242.5, -0.6, y)); xb(195.9, 196.95, 238.0, 242.5, -0.6, 1.0);
  xb(210.6, 210.9, 196.8, 197.1, 0, 3.4); xb(214.6, 214.9, 196.8, 197.1, 0, 3.4);
  // roof albedo hook (v6-roofs-ground): setRoofAlbedo({ slate, flat }, { slateRepeat, flatRepeat }) swaps the slate / membrane maps for Google-derived roof textures; also honours G.roofAlbedo at build time
  const setRoofAlbedo = (maps = {}, rep = {}) => { for (const [k, m] of [['slate', M.slate], ['flat', M.flat]]) if (maps[k]) { const t = maps[k]; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rep[k + 'Repeat'] ?? 1, rep[k + 'Repeat'] ?? 1); t.colorSpace = SRGBColorSpace; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; } };
  if (G && G.roofAlbedo) setRoofAlbedo(G.roofAlbedo, G.roofAlbedo);
  const fp = (p) => p.map((q) => [q[0], q[1]]);
  // closed (non-enterable) massing as full solids, 0.3 m inside the shell walls: hotel blocks north of the lobby wall z 250, the stair tower /
  // court fill / penthouse, and the PMU core between the ballroom, courtyard, concourse and marketplace (also drives the >650 m far proxy)
  const SOLID = (x0, z0, x1, z1, top) => ({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], topY: BY + top });
  const CLOSED = [
    SOLID(273, 153.3, 300.8, 168.1, 18.4), SOLID(266.2, 157.3, 281.4, 195.4, 18.38), SOLID(280.9, 195.8, 296.4, 230, 13.2),
    SOLID(271.2, 230.6, 287.6, 249.7, 13.1), SOLID(288.2, 231.7, 296, 249.7, 6.6),
    SOLID(274.3, 189.3, 282.7, 195.4, 21.4), SOLID(282, 168.7, 293, 195.2, 6), SOLID(290.3, 225.3, 296.2, 230.2, 15.2),
    SOLID(230.6, 220.8, 247.2, 249.8, 13.2), SOLID(247.8, 220.8, 257.9, 244.6, 8.4), SOLID(241.2, 250.5, 253.2, 271, 13.2),
  ];
  return {
    id: 'union', group, solids: [...CLOSED, ...IN.solids], boxes: [...FB, ...XB, ...IN.boxes], footprints: [fp(FP), fp(CLUB)], replaces: ['way/117146490', 'way/117146483'],
    interiorBoxes: IN.interiorBoxes, clear: [fp(FP), fp(CLUB)], lights: IN.lights, navOpen: IN.navOpen, terrainAware: true,
    update: upd, setRoofAlbedo, stats: group.userData.stats,
  };
}

// ---------- walk-in interiors (interior-kit; world x/z, local y above each level's floor) ----------
//   K1: 1st floor at BY + 1.0 (Great Hall, lounges, concourse, west wing, ballroom, east room), KG: Atlas Family Marketplace at BY - 2.8 + South Terrace,
//   KB: grade level (Union Club lobby behind PMU-E1, west dining terrace)
function buildInteriors(BY) {
  const IM = interiorMaterials(), KIT = IM.kit;
  const K1 = createInterior({ baseY: BY + 1, materials: KIT, name: 'union-f1' });
  const KG = createInterior({ baseY: BY - 2.8, materials: { ...KIT, floor: IM.terrazzo }, name: 'union-marketplace' });
  const KB = createInterior({ baseY: BY, materials: KIT, name: 'union-grade' });
  const R = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
  const col = (K, x0, z0, x1, z1, y0, y1, surface = 'concrete') => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { surface });
  const blk = (K, m, x0, y0, z0, x1, y1, z1, c) => { K.box(K.buf(m), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); if (c) col(K, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), Math.min(y0, y1), Math.max(y0, y1), c === true ? 'concrete' : c); };
  const ceil = (K, x0, z0, x1, z1, y, m = IM.plaster) => blk(K, m, x0, y, z0, x1, y + 0.12, z1);
  const quad = (K, m, a, b, c, d) => K.buf(m).q(a, b, c, d, 1, 1);
  const wall = (K, a, b, y1, o = {}) => K.wallWithOpenings(a, b, { y1, thick: 0.3, ...o });
  const stoneWall = (a, b, y1, doors = []) => wall(K1, a, b, y1, { thick: 0.4, mat: IM.stone, revealMat: IM.stone, doors });
  // pointed (Collegiate Gothic) arch of square stone beams in a vertical plane: P(u, y) -> local point
  const arch = (K, m, P, u0, u1, ySp, rise, w = 0.16) => { const N = 10; let prev = P(u0, ySp); for (let i = 1; i <= N; i++) { const t = -1 + (2 * i) / N, cur = P(u0 + ((t + 1) / 2) * (u1 - u0), ySp + rise * Math.pow(Math.max(0, 1 - Math.abs(t)), 0.45)); K.beam(K.buf(m), prev, cur, w); prev = cur; } };

  // ===== K1: 1st floor (BY + 1.0) =====
  K1.slab(R(201.6, 271.5, 246.1, 278), 0); // E-W concourse
  K1.slab(R(201.6, 278, 241, 297), 0, { mat: IM.parquet, holes: [R(236.5, 279.6, 241, 282.4)] }); // West + East Main Lounges (Marketplace stair well)
  K1.slab(R(226.9, 297, 243.5, 301.3), 0, { mat: IM.parquet }); // alcove in the front-high bay
  K1.slab(R(241, 278, 261, 297), 0, { holes: [R(241, 279.6, 242.2, 282.4)] }); // Great Hall
  K1.slab(R(246.1, 276.7, 261, 278), 0);
  K1.slab(R(245.2, 297, 256.6, 301.7), 0); // tower vestibule behind PMU-S1
  K1.slab(R(261, 276.7, 296.2, 296.7), 0, { mat: IM.carpet }); // east room
  K1.slab(R(271, 263.4, 286.8, 276.7), 0, { mat: IM.carpet }); // lobby stair hall (from the Union Club lobby)
  K1.slab(R(201.4, 202.6, 216, 271.5), 0); // west wing
  K1.slab(R(196.5, 234.3, 201.4, 246.2), 0); // west pavilion lobby (PMU-W1)
  K1.slab(R(216, 202.4, 253, 220.1), 0, { mat: IM.parquet }); // North Ballroom
  K1.slab(R(210.3, 199.1, 215.2, 202.6), 0); // north bay (PMU-N1)
  K1.slab(R(216, 250.3, 240.7, 271.5), 0, { mat: IM.plaster }); // closed: Marketplace roof under the light wells
  // ceilings
  ceil(K1, 201.6, 278, 226.7, 297, 6.0); ceil(K1, 226.7, 278, 241, 297, 5.6); ceil(K1, 226.9, 297, 243.5, 301.3, 5.6);
  ceil(K1, 201.4, 202.6, 216, 278, 4.6); ceil(K1, 216, 271.5, 246.1, 278, 4.6); ceil(K1, 196.5, 234.3, 201.4, 246.2, 4.6); ceil(K1, 210.3, 197, 215.2, 202.6, 4.6);
  ceil(K1, 216, 202.4, 253, 220.1, 6.6, IM.oak); ceil(K1, 261, 276.7, 296.2, 296.7, 6.0); ceil(K1, 271, 263.4, 286.8, 276.7, 5.0); ceil(K1, 245.2, 297, 256.6, 301.7, 5.0);
  // walls (plaster rooms)
  wall(K1, [216, 220.1], [216, 271.5], 4.6); // west wing | Marketplace light wells
  wall(K1, [216, 202.6], [216, 220.1], 6.6, { doors: [2.2, 6.6, 11, 15.4].map((u) => ({ u, width: 2.6, y1: 3.6 })) }); // ballroom arcade
  wall(K1, [216, 220.1], [253.1, 220.1], 6.6); // ballroom south
  wall(K1, [216, 271.5], [246.1, 271.5], 4.6); wall(K1, [246.1, 271.5], [246.1, 276.7], 4.6); wall(K1, [246.1, 276.7], [246.1, 278], 8.8); // concourse north / east
  wall(K1, [201.6, 278], [241, 278], 6.0, { doors: [[4.4, 10.4], [14.4, 20.4], [25.9, 29.9]].map(([u0, u1]) => ({ u0, u1, y1: 3.6 })) }); // concourse | lounges
  wall(K1, [226.7, 278], [226.7, 297], 6.0, { doors: [{ u0: 3, u1: 7, y1: 3.6 }, { u0: 11, u1: 15, y1: 3.6 }] }); // West | East Main Lounge
  wall(K1, [261, 276.7], [296.5, 276.7], 6.0, { doors: [{ u0: 15, u1: 20.6, y1: 3.6 }] }); wall(K1, [286.7, 271.3], [286.7, 276.7], 5.0);
  // Great Hall: limestone walls, cased openings with pointed hoods
  stoneWall([241, 278], [246.1, 278], 8.8, [{ u0: 0.6, u1: 4.6, y1: 4.0 }]);
  stoneWall([246.1, 276.7], [261, 276.7], 9.4);
  stoneWall([241, 278], [241, 297], 9.4, [{ u0: 1.6, u1: 4.4, y1: 5.2 }, { u0: 7.2, u1: 11.6, y1: 4.6 }, { u0: 12.6, u1: 16.6, y1: 4.6 }]);
  stoneWall([261, 276.7], [261, 297], 9.4, [{ u0: 2.8, u1: 7.8, y1: 4.6 }, { u0: 9.8, u1: 14.8, y1: 4.6 }]);
  stoneWall([241, 297], [261, 297], 9.4, [{ u0: 6.3, u1: 13.6, y1: 4.8 }]);
  stoneWall([245.2, 297.2], [245.2, 301.5], 5.0); stoneWall([256.6, 297.2], [256.6, 301.5], 5.0);
  { // hall decoration: pilasters, cap band, pointed hoods over the openings, blind arcade (north), coffered timber ceiling with coves, chandeliers, campus model
    const S = IM.stone, fW = 241.2, fE = 260.8, fS = 296.8, fN = 276.9;
    for (const z of [278.7, 283.8, 290.1, 295.8]) { blk(K1, S, fW, 0, z - 0.32, fW + 0.25, 7.3, z + 0.32); blk(K1, S, fW, 0, z - 0.4, fW + 0.32, 0.5, z + 0.4); }
    for (const z of [278.7, 285.5, 292.8, 295.8]) { blk(K1, S, fE - 0.25, 0, z - 0.32, fE, 7.3, z + 0.32); blk(K1, S, fE - 0.32, 0, z - 0.4, fE, 0.5, z + 0.4); }
    for (const x of [243.5, 258.5]) blk(K1, S, x - 0.32, 0, fS - 0.25, x + 0.32, 7.3, fS);
    blk(K1, S, fW, 7.3, 278.2, fW + 0.3, 7.6, 296.8); blk(K1, S, fE - 0.3, 7.3, 276.9, fE, 7.6, 296.8); blk(K1, S, 241.2, 7.3, fS - 0.3, 260.8, 7.6, fS); blk(K1, S, 246.1, 7.3, fN, 260.8, 7.6, fN + 0.3); blk(K1, S, 241.2, 7.3, 278.2, 246.1, 7.6, 278.5); // cap band
    arch(K1, S, (u, y) => [u, y, fS - 0.08], 247.3, 254.6, 4.8, 1.9, 0.22); arch(K1, S, (u, y) => [u, y, fS - 0.08], 247.3, 254.6, 4.8, 1.6, 0.12); // over the south doors
    for (const [z0, z1, h] of [[279.6, 282.4, 5.2], [285.2, 289.6, 4.6], [290.6, 294.6, 4.6]]) arch(K1, S, (u, y) => [fW + 0.08, y, u], z0, z1, h, 1.2, 0.18);
    for (const [z0, z1] of [[279.5, 284.5], [286.5, 291.5]]) arch(K1, S, (u, y) => [fE - 0.08, y, u], z0, z1, 4.6, 1.3, 0.18);
    for (let k = 0; k < 6; k++) { const u0 = 247.2 + k * 2.2, u1 = u0 + 2.2; arch(K1, S, (u, y) => [u, y, fN + 0.1], u0, u1, 3.4, 1.1, 0.14); blk(K1, S, u0 - 0.09, 0.5, fN, u0 + 0.09, 3.4, fN + 0.18); }
    blk(K1, S, 260.2, 0.5, fN, 260.4, 3.4, fN + 0.18); blk(K1, S, 246.4, 0, fN, 260.8, 0.5, fN + 0.22); // last colonette, blind-arcade dado
    // coffered ceiling: red coffer field at 9.2 over oak beams, plaster coves down to the north (7.4) and south (6.9) walls
    blk(K1, IM.coffer, 241, 9.2, 278.4, 261, 9.3, 294.6);
    quad(K1, IM.plaster, [241, 9.2, 278.4], [261, 9.2, 278.4], [261, 7.4, 276.7], [241, 7.4, 276.7]); quad(K1, IM.plaster, [241, 9.2, 294.6], [241, 6.9, 297], [261, 6.9, 297], [261, 9.2, 294.6]);
    for (let x = 243.5; x < 260; x += 2.5) blk(K1, IM.oak, x - 0.14, 8.8, 278.4, x + 0.14, 9.2, 294.6);
    for (let z = 281.1; z < 294; z += 2.7) blk(K1, IM.oak, 241, 8.8, z - 0.14, 261, 9.2, z + 0.14);
    blk(K1, IM.oak, 241, 8.7, 278.25, 261, 9.2, 278.55); blk(K1, IM.oak, 241, 8.7, 294.45, 261, 9.2, 294.75);
    for (let x = 243.5; x < 260; x += 2.5) for (let z = 281.1; z < 294; z += 2.7) blk(K1, IM.gold, x - 0.2, 8.72, z - 0.2, x + 0.2, 8.8, z + 0.2);
    // three warm chandeliers (style sheet: wrought-brass rings of candle bulbs)
    for (const [x, z, yR] of [[251, 285.5, 5.9], [244.5, 285.5, 5.7], [257.5, 285.5, 5.7]]) {
      const BR = K1.buf(IM.brass), LT = K1.buf(IM.light); K1.beam(BR, [x, 9.2, z], [x, yR + 0.5, z], 0.05); K1.box(BR, x, yR + 0.25, z, 0.28, 0.6, 0.28);
      for (const [rr, yy, n] of [[0.95, yR, 10], [0.55, yR + 0.55, 6]]) for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, p = [x + Math.cos(a0) * rr, yy, z + Math.sin(a0) * rr];
        K1.beam(BR, p, [x + Math.cos(a1) * rr, yy, z + Math.sin(a1) * rr], 0.05); if (i % 2 === 0) K1.beam(BR, p, [x, yR + 0.3, z], 0.03);
        K1.box(BR, p[0], yy + 0.06, p[2], 0.06, 0.12, 0.06); K1.box(LT, p[0], yy + 0.2, p[2], 0.07, 0.16, 0.07);
      }
      K1.light(x, yR - 0.1, z, { color: 0xffcf88, intensity: 16, distance: 18 });
    }
    // Purdue campus scale model on an oak table
    blk(K1, IM.oak, 249.4, 0, 282.5, 252.6, 0.85, 284.5); blk(K1, IM.green, 249.5, 0.85, 282.6, 252.5, 0.9, 284.4); col(K1, 249.4, 282.5, 252.6, 284.5, 0, 0.95, 'wood');
    for (let i = 0; i < 30; i++) { const x = 249.6 + rnd() * 2.6, z = 282.75 + rnd() * 1.5, w = 0.08 + rnd() * 0.16, d = 0.06 + rnd() * 0.12; if (Math.abs(x - 251) < 0.2 && Math.abs(z - 283.5) < 0.2) continue; blk(K1, IM.brick, x - w / 2, 0.9, z - d / 2, x + w / 2, 0.93 + rnd() * 0.1, z + d / 2); }
    blk(K1, IM.gold, 250.97, 0.9, 283.47, 251.03, 1.22, 283.53); blk(K1, IM.stone, 249.2, 0, 282.3, 252.8, 0.08, 284.7);
  }
  // Marketplace stair well: limestone balustrades round the hole (lounge + hall)
  for (const z of [279.45, 282.4]) blk(K1, IM.stone, 236.5, 0, z, 242.2, 1.0, z + 0.15, true);
  blk(K1, IM.stone, 236.35, 0, 279.45, 236.5, 1.0, 282.55, true);
  // fireplaces: West Main Lounge (west wall, facing +x) and East Main Lounge (concourse wall, facing +z)
  const fireplace = (cx, cz, dir) => {
    const t = [-dir[1], dir[0]], P = (u, o) => [cx + t[0] * u + dir[0] * o, cz + t[1] * u + dir[1] * o];
    const bb = (u0, u1, o0, o1, y0, y1, m) => { const a = P(u0, o0), b = P(u1, o1); blk(K1, m, a[0], y0, a[1], b[0], y1, b[1]); };
    bb(-1.5, -1.0, 0, 0.55, 0, 1.3, IM.stone); bb(1.0, 1.5, 0, 0.55, 0, 1.3, IM.stone); bb(-1.0, 1.0, 0, 0.5, 0.95, 1.3, IM.stone);
    bb(-1.65, 1.65, 0, 0.7, 1.3, 1.45, IM.stone); bb(-1.3, 1.3, 0, 0.22, 1.45, 3.2, IM.oak); bb(-1.4, 1.4, 0, 0.3, 3.2, 3.35, IM.stone);
    bb(-1.0, 1.0, 0, 0.1, 0, 0.95, IM.dark); bb(-1.7, 1.7, 0.55, 1.15, 0, 0.04, IM.stone); bb(-0.9, 0.9, 0.12, 0.45, 0.05, 0.12, IM.brass);
    const a = P(-1.65, 0), b = P(1.65, 0.7); col(K1, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), 0, 1.45);
  };
  fireplace(201.6, 290, [1, 0]); fireplace(233.3, 278.15, [0, 1]);
  // seating
  K1.loungeSeating(205.6, 290, { yaw: -Math.PI / 2 }); K1.loungeSeating(212.5, 284); K1.loungeSeating(220, 284); K1.loungeSeating(212.5, 292.5, { yaw: Math.PI }); K1.loungeSeating(220, 292.5, { yaw: Math.PI });
  K1.loungeSeating(233.5, 288.5); K1.loungeSeating(233.5, 294.2, { yaw: Math.PI }); K1.loungeSeating(235, 299.4, { n: 1 });
  K1.loungeSeating(208.5, 252); K1.loungeSeating(278.5, 286.5); K1.loungeSeating(274, 270, { n: 1 });
  blk(K1, IM.oak, 250, 0, 203.2, 252.6, 0.6, 219.3, 'wood'); // ballroom stage
  // north-bay entrance stair (PMU-N1: grade -> 1st floor)
  K1.stairs({ x: 212.75, z: 197.6, dir: [0, 1], width: 3.4, y0: -1, rise: 1, mat: IM.stone, riserMat: IM.stone });
  // lights
  for (const [x, y, z] of [[251, 4.2, 299.5], [214, 5.0, 287.5], [234, 4.6, 289.5], [234.5, 5.6, 211], [208.5, 3.8, 240], [278.5, 5.0, 286.5], [223, 3.8, 275]]) K1.light(x, y, z, { color: 0xffe2b8, intensity: 10, distance: 16 });
  for (const [r, y1] of [[R(201.6, 278, 226.7, 297), 6], [R(226.7, 278, 241, 297), 5.6], [R(226.9, 297, 243.5, 301.3), 5.6], [R(241, 276.7, 261, 297), 9.4], [R(245.2, 297, 256.6, 301.7), 5], [R(201.6, 271.5, 246.1, 278), 4.6],
    [R(201.4, 202.6, 216, 271.5), 4.6], [R(196.5, 234.3, 201.4, 246.2), 4.6], [R(216, 202.4, 253, 220.1), 6.6], [R(261, 276.7, 296.2, 296.7), 6], [R(271, 263.4, 286.8, 276.7), 5], [R(210.3, 197, 215.2, 202.6), 4.6]]) K1.interior(r, -1, y1);

  // ===== KB: grade (BY): Union Club lobby behind PMU-E1, stair up to the east room; west dining terrace =====
  KB.slab(R(287.9, 250, 296.3, 264), 0.02, { thick: 0.02, mat: IM.terrazzo }); KB.slab(R(270.9, 250, 287.9, 263.8), 0.02, { thick: 0.02, mat: IM.carpet });
  wall(KB, [270.9, 250], [296.3, 250], 3.6); ceil(KB, 287.9, 250, 296.3, 264, 3.6); ceil(KB, 270.9, 250, 287.9, 263.8, 3.4);
  KB.stairs({ x: 278.8, z: 261.9, dir: [0, 1], width: 4.2, y0: 0, rise: 1.0, mat: IM.stone, riserMat: IM.stone });
  blk(KB, IM.oak, 291, 0, 251.5, 294.5, 1.05, 252.3, 'wood'); blk(KB, IM.stone, 290.9, 1.05, 251.4, 294.6, 1.12, 252.4); // reception desk
  KB.loungeSeating(280, 255.5); KB.light(285, 2.9, 256.5, { color: 0xffe2b8, intensity: 9, distance: 15 });
  KB.interior(R(287.9, 250, 296.3, 264), 0, 3.6); KB.interior(R(270.9, 250, 287.9, 263.8), 0, 3.4);
  { // west dining terrace: limestone paving, black-steel pergola, seat walls, tables
    blk(KB, IM.stone, 191, 0, 259.5, 201.2, 0.04, 281.5);
    const ST = KB.buf(IM.steel);
    for (const x of [192, 200]) { for (let z = 260.5; z <= 280.6; z += 4) { blk(KB, IM.steel, x - 0.08, 0, z - 0.08, x + 0.08, 3.0, z + 0.08, 'metal'); } blk(KB, IM.steel, x - 0.1, 2.8, 260.4, x + 0.1, 3.0, 280.6); }
    for (let z = 260.6; z < 280.5; z += 0.6) KB.beam(ST, [191.8, 3.06, z], [200.2, 3.06, z], 0.07);
    for (const [z0, z1] of [[259.5, 266], [268, 274], [276, 281.5]]) blk(KB, IM.stone, 191, 0, z0, 191.45, 0.45, z1, true);
    KB.studyTables(R(193.2, 262, 199, 279), { gapZ: 2.2 });
  }

  // ===== KG: Atlas Family Marketplace (BY - 2.8) + walk-out South Terrace (PMU-S2) =====
  KG.slab(R(205.3, 250.3, 240.7, 296.8), 0.02, { thick: 0.02 }); KG.slab(R(211, 296.8, 221, 301.6), 0.02, { thick: 0.02 });
  wall(KG, [205.3, 250.3], [205.3, 296.8], 3.5); wall(KG, [205.3, 250.3], [240.7, 250.3], 3.5);
  wall(KG, [240.7, 250.3], [240.7, 296.8], 3.5, { doors: [{ u0: 29.3, u1: 32.1, y1: 3.5 }] });
  wall(KG, [205.3, 296.8], [240.7, 296.8], 3.5, { doors: [{ u0: 5.7, u1: 15.7, y1: 2.8 }] });
  wall(KG, [240.7, 279.45], [242.4, 279.45], 3.8, { thick: 0.15, mat: IM.stone }); wall(KG, [240.7, 282.55], [242.4, 282.55], 3.8, { thick: 0.15, mat: IM.stone });
  KG.stairs({ x: 236.5, z: 281, dir: [1, 0], width: 2.8, y0: 0, rise: 3.8, mat: IM.oak, riserMat: IM.stone }); // up to the Great Hall (top x 242.2)
  for (const r of [R(205.3, 250.3, 240.7, 279.6), R(205.3, 282.4, 240.7, 296.8), R(205.3, 279.6, 236.5, 282.4)]) KG.ceilingGrid(r, 3.45, { lights: false, tile: 1.2 });
  for (const [x, z] of [[213, 262], [231, 268], [222, 288]]) KG.light(x, 3.1, z, { color: 0xfff1dc, intensity: 12, distance: 18 });
  for (const x of [210.5, 220.5, 230.5]) for (const z of [256, 263, 270, 277, 286, 293]) KG.column(x, z, { size: 0.55, y1: 3.45, mat: IM.stone });
  { // food-hall counters: dark fascia, terrazzo tops, lit menu boards (north wall + west wall), with colliders
    for (const [x0, x1] of [[207.5, 214], [216, 223], [225, 232], [234, 239.5]]) { blk(KG, IM.fascia, x0, 0, 251.2, x1, 1.0, 252.4, true); blk(KG, IM.terrazzo, x0 - 0.05, 1.0, 251.15, x1 + 0.05, 1.06, 252.5); blk(KG, IM.light, x0 + 0.3, 2.2, 250.5, x1 - 0.3, 2.9, 250.56); blk(KG, IM.steel, x0, 0, 250.5, x1, 2.0, 250.6); }
    for (const [z0, z1] of [[255, 263], [266, 274], [284, 292]]) { blk(KG, IM.fascia, 206.6, 0, z0, 207.8, 1.0, z1, true); blk(KG, IM.terrazzo, 206.5, 1.0, z0 - 0.05, 207.85, 1.06, z1 + 0.05); blk(KG, IM.light, 205.5, 2.2, z0 + 0.3, 205.56, 2.9, z1 - 0.3); }
  }
  KG.studyTables(R(211.5, 257, 219.5, 276)); KG.studyTables(R(221.5, 257, 229.5, 276)); KG.studyTables(R(222, 284.5, 229.8, 295.5)); KG.studyTables(R(231.2, 284.5, 239.5, 295.5));
  { // vestibule, limestone foundation wall with glass doors, sunken South Terrace, steps up to the lawn
    wall(KG, [211, 296.8], [211, 301.6], 3.5); wall(KG, [221, 296.8], [221, 301.6], 3.5); KG.slab(R(211, 296.8, 221, 301.6), 3.5, { thick: 0.15 });
    wall(KG, [208, 301.6], [223, 301.6], 2.8, { thick: 0.4, mat: IM.stone, revealMat: IM.stone, doors: [{ u0: 6, u1: 9.6, y1: 2.6, glass: true }], windows: [{ u0: 3.4, u1: 5.6, y0: 0.6, y1: 2.4 }, { u0: 10.4, u1: 12.6, y0: 0.6, y1: 2.4 }] });
    KG.slab(R(208, 301.8, 223, 305), 0.02, { thick: 0.02, mat: IM.stone });
    KG.stairs({ x: 215.5, z: 305, dir: [0, 1], width: 15, y0: 0, rise: 2.8, mat: IM.stone, riserMat: IM.stone, rails: false });
    blk(KG, IM.stone, 208, 0, 309.2, 223, 2.82, 310.8, true);
    for (const [x0, x1] of [[204.6, 208], [223, 227.2]]) blk(KG, IM.stone, x0, 0, 301.6, x1, 2.82, 311, true);
    for (const [x0, x1] of [[207.7, 208], [223, 223.3]]) blk(KG, IM.stone, x0, 2.82, 301.8, x1, 3.77, 309.2, true);
    for (const [x0, x1] of [[208, 208.5], [222.5, 223]]) blk(KG, IM.stone, x0, 0, 302, x1, 0.45, 305, true);
    const ST = KG.buf(IM.steel);
    for (const x of [208.4, 222.6]) { for (const z of [302.2, 304.6]) blk(KG, IM.steel, x - 0.07, 0, z - 0.07, x + 0.07, 3.2, z + 0.07, 'metal'); KG.beam(ST, [x, 3.2, 302.1], [x, 3.2, 304.7], 0.12); }
    for (let z = 302.2; z < 304.7; z += 0.5) KG.beam(ST, [208.3, 3.28, z], [222.7, 3.28, z], 0.06);
    KG.studyTables(R(209, 302.3, 213.2, 304.9)); KG.studyTables(R(218.4, 302.3, 222, 304.9));
  }
  KG.interior(R(205.3, 250.3, 240.7, 296.8), 0, 3.5); KG.interior(R(211, 296.8, 221, 301.6), 0, 3.5);

  const F = [K1.finish(), KG.finish(), KB.finish()];
  return { groups: [K1.group, KG.group, KB.group], solids: F.flatMap((f) => f.solids), boxes: F.flatMap((f) => f.boxes), interiorBoxes: F.flatMap((f) => f.interiorBoxes), lights: F.flatMap((f) => f.lights), navOpen: F.flatMap((f) => f.navOpen), tris: F.reduce((s, f) => s + f.tris, 0) };
}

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
  const { S, CS, DK, WD, GL, PL, ST, CU, CW, FL, FR, glassCol, tint, SL, W, FD, HG, DE, GC, PT, BS } = K, tri = (B, a, b, c, col) => B.q(a, b, c, c, col);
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
      // style sheet: four warm putty-taupe (#B8AD99) leaves, swung OPEN into the vestibule and folded in pairs against the jambs (PMU-S1 is walk-in)
      for (const [x0, x1] of [[249.0, 249.08], [249.1, 249.18], [252.72, 252.8], [252.82, 252.9]]) {
        box(PT, x0, 1.0, D.zb - 0.95, x1, 4.25, D.zb - 0.02); const xo = x0 < 251 ? x1 + 0.005 : x0 - 0.005;
        for (const [za, zb] of [[D.zb - 0.8, D.zb - 0.55], [D.zb - 0.42, D.zb - 0.17]]) GC.q([xo, 3.0, za], [xo, 3.0, zb], [xo, 3.75, zb], [xo, 3.75, za]);
        box(ST, x0 < 251 ? x1 : x0 - 0.05, 2.1, D.zb - 0.9, x0 < 251 ? x1 + 0.05 : x0, 2.6, D.zb - 0.85);
      }
      for (const [a, b] of [[248.6, 249.0], [252.9, 253.3]]) box(CS, a, 1.0, 301.0, b, 4.3, D.zb + 0.05); // inner reveals through the tower wall
      spandrel(CS, D.pts, 5.85, TOWER.z1 - 0.01); spandrel(CS, D.pts, 5.85, 301.0); // inner head of the arch
      for (let i = 0; i + 1 < D.pts.length; i++) { const [x0, y0] = D.pts[i], [x1, y1] = D.pts[i + 1]; tri(GC, [x0, Math.max(4.3, y0 - 0.04), D.zb + 0.02], [xc, 4.3, D.zb + 0.02], [x1, Math.max(4.3, y1 - 0.04), D.zb + 0.02]); } // leaded Gothic fanlight (clear)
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
      for (const x of [247.25, 254.65]) for (const [h, y0, y1] of [[0.8, 0, 0.3], [0.7, 0.3, 1.45], [0.775, 1.45, 1.62], [0.6, 1.62, 1.8]]) box(CS, x - h, y0, 308.9 - h, x + h, y1, 308.9 + h); // stepped limestone lamp pedestals
    },
    hedge() { // the PURDUE hedge (top-down orthophoto: capitals x 243..261, z 316.5..320.5), boxwood 0.85 m high, 3x5 cells of 0.8 m per letter
      const F = { P: ['111', '101', '111', '100', '100'], U: ['101', '101', '101', '101', '111'], R: ['111', '101', '111', '110', '101'], D: ['110', '101', '101', '101', '110'], E: ['111', '100', '111', '100', '111'] };
      [...'PURDUE'].forEach((ch, li) => F[ch].forEach((row, r) => [...row].forEach((v, c) => { if (v !== '1') return; const x = 243.3 + li * 3.0 + c * 0.8, z = 316.5 + r * 0.8; box(HG, x - 0.04, 0, z - 0.04, x + 0.84, 0.62 - ((li * 7 + r * 3 + c) % 3) * 0.03, z + 0.84); })));
    },
    westPavilion() { // 14.8 m box x 196.5..210.5, z 234..246.5: arched lobby door on the west face with a porte-cochere canopy on stone piers
      const x0 = 196.5, zc = 240.25, r = 1.7, ySp = 3.4, xf = x0; // PMU-W1: open arched doorway (z 238.55..241.95, sill 1.0), clear fanlight
      for (const s of [-1, 1]) box(S, xf - 0.25, 0.5, zc + s * (r + 0.55) - 0.25, xf, 6.5, zc + s * (r + 0.55) + 0.25);
      box(CS, xf - 0.2, 6.5, zc - r - 0.8, xf, 7.1, zc + r + 0.8);
      const N = 8; for (let i = 0; i < N; i++) { const t0 = Math.PI - (i * Math.PI) / N, t1 = Math.PI - ((i + 1) * Math.PI) / N, p0 = [ySp + r * Math.sin(t0), zc + r * Math.cos(t0)], p1 = [ySp + r * Math.sin(t1), zc + r * Math.cos(t1)];
        tri(GC, [xf - 0.02, p0[0], p0[1]], [xf - 0.02, ySp, zc], [xf - 0.02, p1[0], p1[1]]);
        W.q([xf - 0.02, p0[0], p0[1]], [xf - 0.02, p1[0], p1[1]], [xf - 0.02, 5.15, p1[1]], [xf - 0.02, 5.15, p0[1]], tint()); // brick spandrel up to the hole head
        CS.q([xf, p0[0], p0[1]], [xf, p1[0], p1[1]], [xf + 0.45, p1[0], p1[1]], [xf + 0.45, p0[0], p0[1]]); }
      box(FR, xf - 0.04, ySp - 0.05, zc - r, xf + 0.04, ySp + 0.05, zc + r);
      for (const z of [zc - r, zc + r]) box(CS, xf, 1.0, z - (z < zc ? 0.06 : 0), xf + 0.45, ySp, z + (z < zc ? 0 : 0.06)); // reveals through the wall
      [[193.5, 0.2], [194.1, 0.4], [194.7, 0.6], [195.3, 0.8], [195.9, 1.0]].forEach(([x, y], k) => box(S, x, 0, 238.0, k === 4 ? 196.95 : x + 0.6, y, 242.5)); // steps up to the sill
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
      // PMU-E1: four clear glass leaves standing open (swung in, folded against the jambs), steel frames, clear transom
      for (const z of [255.6, 255.7, 259.3, 259.4]) { GC.q([295.3, 0.05, z], [296.25, 0.05, z], [296.25, 2.8, z], [295.3, 2.8, z]); box(ST, 295.26, 0, z - 0.03, 296.28, 0.1, z + 0.03); box(ST, 295.26, 2.75, z - 0.03, 296.28, 2.85, z + 0.03); box(ST, 295.26, 0, z - 0.03, 295.32, 2.85, z + 0.03); }
      for (const z of [255.45, 259.55]) box(ST, 296.3, 0, z - 0.05, 296.44, 3.06, z + 0.05); box(ST, 296.3, 2.8, 255.4, 296.44, 2.88, 259.6); GC.q([296.38, 2.88, 255.5], [296.38, 2.88, 259.5], [296.38, 3.0, 259.5], [296.38, 3.0, 255.5]);
      { // skylight on the low east wing's slate roof, south of the porte-cochere (DD33): a framed 5-pane strip on the east slope
        const sl = (t, z) => [296.75 - t * 2.45, 4.6 + t * 2.0, z], nO = (p, o) => [p[0] + 0.632 * o, p[1] + 0.775 * o, p[2]];
        const t0 = 0.3, t1 = 0.86, za = 244.2, zb = 250.6; PL.q(nO(sl(t0, za), 0.06), nO(sl(t1, za), 0.06), nO(sl(t1, zb), 0.06), nO(sl(t0, zb), 0.06));
        for (const [ta, tb, zz0, zz1] of [[t0, t0 + 0.04, za, zb], [t1 - 0.04, t1, za, zb]]) ST.q(nO(sl(ta, zz0), 0.12), nO(sl(tb, zz0), 0.12), nO(sl(tb, zz1), 0.12), nO(sl(ta, zz1), 0.12));
        for (let k = 0; k < 5; k++) { const zz0 = za + 0.12 + k * 1.26, zz1 = zz0 + 1.14; GL.q(nO(sl(t0 + 0.05, zz0), 0.1), nO(sl(t1 - 0.05, zz0), 0.1), nO(sl(t1 - 0.05, zz1), 0.1), nO(sl(t0 + 0.05, zz1), 0.1), glassCol()); }
      }
      // concrete planter wall on the Grant St kerb with end posts
      box(CS, 309.2, 0, 251.5, 309.75, 0.85, 263.5); for (const z of [251.2, 263.8]) box(CS, 309.15, 0, z - 0.28, 309.8, 1.25, z + 0.28);
    },
    portals() { // PMU-N1: limestone jambs + lintel round the north-bay doorway (x 210.9..214.6), small hood
      box(CS, 210.6, 0, 196.8, 210.9, 3.4, 197.1); box(CS, 214.6, 0, 196.8, 214.9, 3.4, 197.1); box(CS, 210.9, 3.0, 196.8, 214.6, 3.4, 197.1); box(CS, 210.4, 3.4, 196.6, 215.1, 3.55, 197.15);
      box(CS, 210.9, 0, 196.95, 214.6, 0.04, 197.6); void BS; void WD; void PL;
    },
    props(g) {
      const lamp = new MeshStandardMaterial({ color: 0xfff6e4, emissive: 0xffe9c0, emissiveIntensity: 0.35, roughness: 0.3 }), dark = new MeshStandardMaterial({ color: 0x151515, roughness: 0.55, metalness: 0.4 });
      const bins = new Map(); // one merged mesh per material (draw budget)
      const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = geo.index ? geo.toNonIndexed() : geo.clone(); if (rx || ry || rz) q.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz))); q.translate(x, y, z); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(q); };
      // twin five-globe cast-iron candelabra on the stepped limestone pedestals (style sheet): fluted post, crossed arms, four side globes + crown globe
      const post = new CylinderGeometry(0.07, 0.12, 2.75, 10).translate(0, 1.375, 0), base = new CylinderGeometry(0.2, 0.26, 0.35, 10).translate(0, 0.17, 0), arm = new BoxGeometry(1.06, 0.06, 0.06).translate(0, 2.1, 0);
      const g1 = new SphereGeometry(0.3, 14, 10), g2 = new SphereGeometry(0.2, 12, 8), cup = new CylinderGeometry(0.1, 0.06, 0.18, 8);
      for (const [x, z] of [[247.25, 308.9], [254.65, 308.9]]) {
        add(base, dark, x, 1.8, z); add(post, dark, x, 1.8, z); add(arm, dark, x, 1.8, z); add(arm, dark, x, 1.8, z, 0, Math.PI / 2, 0); add(g1, lamp, x, 4.85, z); add(cup, dark, x, 4.5, z);
        for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { add(g2, lamp, x + dx, 4.15, z + dz); add(cup, dark, x + dx, 3.95, z + dz); }
      }
      const pole = new CylinderGeometry(0.05, 0.08, 4.2, 8).translate(0, 2.1, 0), glob = new SphereGeometry(0.2, 10, 8).translate(0, 4.4, 0), cone = new ConeGeometry(0.2, 0.3, 8).translate(0, 4.7, 0);
      for (const [x, z] of [[236, 303.2], [205.5, 312.5], [309.6, 249.0], [309.6, 266.5]]) for (const [geo, mat] of [[pole, dark], [glob, lamp], [cone, dark]]) add(geo, mat, x, 0, z);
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
      for (const [mat, gs] of bins) { const m = new Mesh(mergeGeometries(gs), mat); m.castShadow = mat === dark || mat === steel; m.receiveShadow = true; g.add(m); }
      void Color; void FL;
    },
  };
}
