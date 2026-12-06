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
import { BoxGeometry, CanvasTexture, Color, ConeGeometry, MeshBasicMaterial, CylinderGeometry, DoubleSide, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Path, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Shape, ShapeGeometry, SphereGeometry, TextureLoader, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bucket, cap, offset, ring } from '../facades.js';
import { TOD } from '../env/sky.js';
import { canWait } from '../hifi/texture-hold.js';
import { unionInterior, clipBuckets, clipHalf, swingProxy, CARVE, CARVE_LOW } from './lib/union-interior.js';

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
];
// alt/dorms-north round 3: OSM's se-bay-2 bump (x 273.7..283.4) is dropped; from the lawn its shadowed west face read as a stray black slab by the terrace umbrellas (owner review)
const FPS = FP.slice(0, FP.findIndex((p) => p[0] === 258.2 && p[1] === 296.5)).concat([[258.2, 297.0], [283.4, 297.0], [283.4, 298.3]]); // solid / floor outline without the bump
const TOWER = { x0: 243.8, z0: 286, x1: 258, z1: 301.5, yt: 21.5 }, TBELTS = [16.25, 17.45, 18.65, 19.85];
// porte-cochere (photos 05 / 06, coordinator critique round 2): a projecting gabled brick mass over the north-south drive, four chunky 1.25 m brick piers (min corners), its east
//   gable face out at the Grant St walk (x 308.4) behind the low planter wall; opening 3.75 m, limestone frieze 3.75..4.95 (THE UNION CLUB carved on the east and south faces),
//   stone band 5.55, eave 6.75, gable band 8.3, apex 10.3 (photo 05 scaled by the ~9 m face)
const PS = 1.25, PIERS = [[299.6, 253.0], [307.15, 253.0], [299.6, 260.75], [307.15, 260.75]], PORTE = { x0: 299.6, x1: 308.4, z0: 253.0, z1: 262.0, zc: 257.5, yF: 3.75, yB: 4.95, yE: 6.75, yG: 8.3, yR: 10.3 };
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
function cobbleTexture() { // 2 m x 2 m of grey-brown concrete cobble pavers (~0.2 x 0.2 m, staggered courses, tumbled edges): the Union Club drive under the porte-cochere (photo 06)
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#6f6a62'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 10; r++) for (let k = -1; k < 11; k++) { const v = 0.78 + rnd() * 0.3, w = 22 + rnd() * 6, x = k * 25.6 + (r % 2 ? 12.8 : 0) + rnd() * 2; g.fillStyle = `rgb(${142 * v | 0},${134 * v | 0},${122 * v | 0})`; g.fillRect(x + 1.5, r * 25.6 + 1.5, w - 1, 22.6); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 1.5, r * 25.6 + 20, w - 1, 4); }
  for (let i = 0; i < 300; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(30,28,25,.14)' : 'rgba(210,205,195,.08)'; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 7, 2 + rnd() * 5); }
  return tx(c);
}
function mulchTexture() { const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = '#3d2a1e'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { const v = rnd(); g.fillStyle = v < 0.4 ? 'rgba(20,12,8,.5)' : v < 0.8 ? 'rgba(110,72,44,.45)' : 'rgba(150,110,70,.35)'; g.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 4, 1 + rnd() * 2); } return tx(c); }
function lettersTexture() { // "THE UNION CLUB" carved (V-cut) into the porte-cochere's limestone frieze (photo 05): dark shadowed capitals with a light lower lip, legible from across Grant St
  const c = cv(1024, 104), g = c.getContext('2d'); g.clearRect(0, 0, 1024, 104); g.font = 'bold 74px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const s = 'T H E   U N I O N   C L U B'; g.fillStyle = 'rgba(235,228,212,.9)'; g.fillText(s, 514, 57); g.fillStyle = '#2e2620'; g.fillText(s, 512, 53); g.fillStyle = 'rgba(70,60,50,.9)'; g.fillText(s, 512, 55);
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
  const load = (m, file, tint, base = BASE, mul) => new TextureLoader().load(base + file, (t) => { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.colorSpace = SRGBColorSpace; m.map = t; m.color.set(tint && base !== BASE ? tint : 0xffffff); if (mul) m.color.setRGB(mul[0], mul[1], mul[2]); m.needsUpdate = true; }, undefined, canWait(() => m.color.set(tint)));
  const brick = std({ color: 0x6e4a3e, roughness: 0.93, vertexColors: true }), stone = std({ color: 0xb4ad9f, roughness: 0.82 });
  // alt/dorms-north (coordinator critiques, photos 01/05): the baked brick (mean 129,79,67) first read too bright red; the round-1 fix overshot to grey-brown. The real
  //   Union brick is a warm red-orange-brown tapestry with light limestone trim, so the map keeps most of its red and loses a little blue; the stone is a light grey-buff
  //   Owner review (3 Dec): warm red-orange and about 20% lighter on screen; in-game the round-2 wall read (123, 91, 83) at noon, so red is lifted most and blue trimmed
  //   Coordinator (4 Dec): too orange and saturated beside the photo; pulled to a darker brown-red, about #8a4a3a in sun (round 7 sunlit tower read (183, 115, 88))
  //   Round 9 (coordinator: still orange at close range): the map itself is already brown-red (units ~138,70,54, grey mortar); the per-channel tint was dyeing the mortar
  //   orange so the wall read as one flat orange. A near-neutral warm lift keeps the mortar light grey and lets the texture carry the hue
  load(brick, 'brick-pmu.jpg', 0x6e4a3e, BASE, [1.3, 1.08, 1.02]); load(stone, 'limestone-buff.jpg', 0xb4ad9f, BASE, [0.66, 0.7, 0.88]); // tools/g2-union-bake.py: dark brown-red brick, grey mortar; smooth buff limestone
  const far = std({ map: farTexture(), roughness: 0.9 }); load(far, 'north-wing.jpg', 0xffffff, BASE, [1.0, 0.93, 0.9]); /* follows the near brick (round 9) */ // far LOD: the measured, rectified north wing
  const hedge = std({ color: 0x5f8a45, roughness: 0.95 }); load(hedge, 'leaves-albedo.jpg', 0x6f9a50, import.meta.env.BASE_URL + 'campus/walk/');
  return {
    brick, stone, far, hedge, slate: std({ map: slateTexture(), roughness: 0.7 }), slatec: std({ map: slateTexture(), color: 0xc8ccd2, roughness: 0.7 }),
    // top-down orthophoto: the plateau membrane is light grey-white, the north strip and the Union Club flats dark grey
    flat: std({ map: membraneTexture('#a09f9a', '120,120,117', '180,180,176', 0.16, 32), roughness: 0.95 }), // alt/dorms-north: light grey with lap seams every 1 m (was near-white glare from the air)
    pave: std({ map: paverTexture(), roughness: 0.92 }), paveh: std({ map: herringTexture(), roughness: 0.92 }), farstone: std({ color: 0x96918a, roughness: 0.9 }), mulch: std({ map: mulchTexture(), roughness: 1 }), flatd: std({ map: membraneTexture('#4a4d52', '20,22,24', '95,98,102'), roughness: 0.95 }),
    pavec: std({ map: cobbleTexture(), roughness: 0.95 }), curby: std({ color: 0xc8a032, roughness: 0.7 }), conc: std({ map: membraneTexture('#a3a19b', '120,118,112', '190,188,182', 0.1, 64), roughness: 0.95 }), // Union Club drive (photo 06)
    dark: std({ color: 0x3a332d, roughness: 0.75 }), door: std({ color: 0xb3aa98, roughness: 0.6 }), // alt/dorms-north: grey-buff painted doors (photo 03)
    frame: std({ color: 0xcfcbc0, roughness: 0.55 }), wood: std({ color: 0x4a3324, roughness: 0.6 }), deck: std({ color: 0x9c7650, roughness: 0.9 }),
    plate: std({ color: 0x2b3640, roughness: 0.6, metalness: 0.3 }), steel: std({ color: 0x777a7e, roughness: 0.4, metalness: 0.7 }), copper: std({ color: 0x5f8c78, roughness: 0.6, metalness: 0.4 }),
    glass: std({ vertexColors: true, color: 0xffffff, roughness: 0.05, metalness: 0.4, envMapIntensity: 0.9 }),
    // round 10: the frontispiece windows (big tower window, 6-light lancets) read warm and lit at dusk (DD02); by day the same as the other glass
    glasslit: std({ vertexColors: true, color: 0xffffff, roughness: 0.05, metalness: 0.4, envMapIntensity: 0.9, ...(TOD === 'sunset' ? { emissive: 0xffb45e, emissiveIntensity: 0.9 } : {}) }),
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
  const PC = bk('pavec', M.pavec, false, 0.5, 0.5), CY = bk('curby', M.curby), CN = bk('conc', M.conc, false, 0.25, 0.25), DRAPE = new Set(['pave', 'paveh', 'mulch', 'curb', 'pavec', 'curby', 'conc']);
  const ROOT = new Set(['slate', 'slatec', 'flat', 'flatd', 'pave', 'paveh', 'mulch', 'pavec', 'conc']), far = new Group(), near = new Group(), root = new Group(), rect = [];
  // alt/dorms-north round 10: tintK darkens the brick vertex tint (the tower is a darker brown brick than the wings, DD02)
  let tintK = 1; const setTintK = (k) => { tintK = k; };
  const tint = () => { const v = (0.74 + rnd() * 0.16) * tintK; return [v, v * (0.9 + rnd() * 0.06), v * (0.92 + rnd() * 0.08)]; };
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
    // alt/dorms-north round 9, photo 07 (wing west of the tower, behind the porch): 3-light rectangular windows at ground level, a stone sill course, then round-arched
    //   3-light windows standing just above the porch balustrade (the old tall gridded hall windows came from the north wing)
    westFront: (L, b, t) => [pitchRow(L, 4.6, 2.2, b + 1.0, b + 3.0, { cols: 3, rows: 2 }), pitchRow(L, 4.6, 2.4, b + 4.6, b + 7.5, { cols: 3, rows: 3, arch: true })],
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
  cap(FL, ring(FPS.flat()), 0.02); cap(FL, ring(CLUB.flat()), 0.02); // floors of both footprints (closed underside)

  // ----- main-body walls -----
  R.forEach((a, i) => {
    const b = R[(i + 1) % R.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = dz / L;
    // measured layouts on every face: the north wing's 3-light hall windows (long faces) or the east gable's arched triple + pairs (east and short faces)
    const east = nx > 0.9 && a[0] > 290, hall = !east && L >= 20, style = hall ? 'hall' : 'east';
    const rear = hall && -dx / L < -0.9; // north-facing long face (photo 08)
    if (hall && -dx / L > 0.9 && a[0] > 258.5 && b[0] < 257.5) { // alt/dorms-north: south front, split at the tower; east of it the photo-01 rhythm (basement pairs, arches, squares)
      const m = [258, a[1]];
      facade(a, m, 0, EAVE, { rows: STYLES.south, belts: [1.55], stoneBase: 1.55, dormers: true, dormerPitch: 13.1 });
      facade(m, b, 0, EAVE, { rows: STYLES.westFront, belts: [4.35], dormers: true, dormerPitch: 13.1 });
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
      if (isTower) setTintK(0.8);
      facade(a, b, 0, bay.h, { rows, belts: isTower ? [] : bay.stoneBase ? [bay.stoneBase] : bay.h > 10 ? [8.4] : bay.h >= 8 && L >= 20 ? [6.6] : [], cornice: true, stoneWalls: bay.walls === 'stone', stoneBase: bay.stoneBase });
      setTintK(1);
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

  const FEAT = featureBuilders({ setTintK, DR, bk, S, CS, DK, WD, GL, PL, ST, CU, CW, FL, FR, glassCol, tint, SL, W, FD, HG, DE, M, FW, FS, PV, MU, CB, PH, PC, CY, CN });
  FEAT.tower(); FEAT.frontispiece(); FEAT.hedge(); FEAT.westPavilion(); FEAT.court(); FEAT.roofStuff(); FEAT.porte();
  FEAT.porch(); FEAT.gables(); FEAT.grounds(); FEAT.farMasses();

  // PMU interior (interiors phase): open the tower, the lounges and the basement in the exterior buckets (not the far stand-ins, not the swung door leaves)
  const KEEP = new Set(['door', 'lead', 'glass_sw', 'steel_sw']);
  clipBuckets(buckets, [...CARVE, ...CARVE_LOW], (k) => k.startsWith('far') || KEEP.has(k));
  const I = unionInterior();
  // ----- assemble -----
  let tris = 0, trisFar = 0, trisRoot = 0; const byBucket = {}, siteMeshes = [];
  for (const [k, b] of buckets) {
    const m = b.mesh(), n = b.p.length / 9; byBucket[k] = n; if (DRAPE.has(k)) siteMeshes.push(m);
    if (k.startsWith('far')) { far.add(m); trisFar += n; } else { (ROOT.has(k) ? root : near).add(m); tris += n; if (ROOT.has(k)) trisRoot += n; }
    if (k === 'pave' || k === 'paveh' || k === 'mulch' || k === 'pavec' || k === 'conc') m.castShadow = false;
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
    // PMU interior: sink the ground under the Atlas basement (floor -2.8) so the terrain does not run through it; 0.6 m below the floor
    //   for slack in the loader's later median, blend kept inside the building footprint. The rectangles reach one 2 m terrain cell past
    //   the basement walls (west wall moved to x 204 so the cell edge at 202..204 stays inside the 201.2 wall), else the cell ramps up through the floor
    if (isFinite(med) && T.flattenPoly) for (const [x0, z0, x1, z1] of [[203, 263.6, 246.4, 298.4], [244, 283.6, 258.4, 298.4]]) T.flattenPoly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], med - 3.4, 0.5);
  }
  const group = new Group(); group.name = 'union'; group.add(root); group.userData.stats = { tris: Math.round(tris), trisFar: Math.round(trisFar), trisRoot: Math.round(trisRoot), farTotal: Math.round(trisRoot + trisFar), byBucket, coverage };
  if (typeof window !== 'undefined') window.__unionTris = group.userData.stats;
  const solids = [
    // PMU (north of the interior); then the entrance top landing (was a full-height prism over the whole flight, which shut the open front door:
    //   the flight, piers and plinths are now step-height boxes from union-interior.js, so this slot is just the landing, kept to hold indices 2..8)
    clipHalf(FPS, 0, 1, 265), { poly: [[246.8, 302.4], [255.1, 302.4], [255.1, 304.0], [246.8, 304.0]], baseY: -1, topY: 1.0, surface: 'stone' },
    CLUB.map((p) => [p[0], p[1]]),
    ...PIERS.map(([x, z]) => [[x - 0.05, z - 0.05], [x + PS + 0.05, z - 0.05], [x + PS + 0.05, z + PS + 0.05], [x - 0.05, z + PS + 0.05]]), // porte-cochere piers
    [[309.15, 250.9], [309.8, 250.9], [309.8, 264.1], [309.15, 264.1]], // Grant St planter wall
    [[243.2, 316.4], [260.8, 316.4], [260.8, 320.6], [243.2, 320.6]], // PURDUE hedge
    // (indices 0..8 above are referenced by collision-fixes.json) the PMU block either side of the interior strip x 201.2..259, z 265..301.6;
    //   inside it the interior's own walls, slabs and masses (union-interior.js) stand in for the footprint solid
    clipHalf(clipHalf(FPS, 0, -1, -265), 1, 0, 201.2), clipHalf(clipHalf(FPS, 0, -1, -265), -1, 0, -259),
    ...I.solids,
  ];
  for (const l of I.lights) root.add(l); // lifted with root (the loader lifts this sprawling module per direct child)
  // roof albedo hook (v6-roofs-ground): setRoofAlbedo({ slate, flat }, { slateRepeat, flatRepeat }) swaps the slate / membrane maps for Google-derived roof textures; also honours G.roofAlbedo at build time
  const setRoofAlbedo = (maps = {}, rep = {}) => { for (const [k, m] of [['slate', M.slate], ['flat', M.flat]]) if (maps[k]) { const t = maps[k]; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rep[k + 'Repeat'] ?? 1, rep[k + 'Repeat'] ?? 1); t.colorSpace = SRGBColorSpace; m.map = t; m.color.set(0xffffff); m.needsUpdate = true; } };
  if (G && G.roofAlbedo) setRoofAlbedo(G.roofAlbedo, G.roofAlbedo);
  return {
    id: 'union', group, solids, boxes: I.boxes, interiorBoxes: I.interiorBoxes, lights: I.lights, navOpen: I.navOpen, interior: I.interior,
    update: (t) => { upd(t); I.update(); }, setRoofAlbedo, stats: group.userData.stats, view: VIEW, clear: FEAT.clear,
  };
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
  const { DR, S, CS, DK, WD, GL, PL, ST, CU, CW, FL, FR, glassCol, tint, SL, W, FD, HG, DE, M, FW, FS, PV, MU, CB, PH, PC, CY, CN } = K, tri = (B, a, b, c, col) => B.q(a, b, c, c, col);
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
    const G2 = o.glass || GL;
    PL.q([xa, ya, zb], [xb, ya, zb], [xb, spring, zb], [xa, spring, zb]);
    const gw = (xb - xa) / cols, gh = (spring - ya) / rows;
    for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) fz(G2, xa + c * gw + 0.05, ya + q * gh + 0.05, xa + (c + 1) * gw - 0.05, ya + (q + 1) * gh - 0.05, zb + 0.03, glassCol());
    for (let i = 0; i < N; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (y0 - spring + y1 - spring < 0.02) continue; PL.q([x0, spring, zb], [x1, spring, zb], [x1, y1, zb], [x0, y0, zb]); G2.q([x0, spring + 0.04, zb + 0.03], [x1, spring + 0.04, zb + 0.03], [x1, Math.max(spring + 0.05, y1 - 0.05), zb + 0.03], [x0, Math.max(spring + 0.05, y0 - 0.05), zb + 0.03], glassCol()); }
    for (let c = 1; c < cols; c++) { const x = xa + c * gw, top = spring + archY(kind, (x - xc) / r, rise); box(FR, x - 0.05, ya, zb, x + 0.05, top, zb + 0.12); }
    for (let q = 1; q < rows; q++) box(FR, xa, ya + q * gh - 0.04, zb, xb, ya + q * gh + 0.04, zb + 0.1);
    if (rise > 0) { box(FR, xa, spring - 0.05, zb, xb, spring + 0.05, zb + 0.12); for (let i = 1; i < N; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (i < N) FR.q([x0, y0 - 0.25, zb + 0.1], [x1, y1 - 0.25, zb + 0.1], [x1, y1 - 0.12, zb + 0.1], [x0, y0 - 0.12, zb + 0.1]); } } // tracery ring
    return { pts, xc, r, zb };
  }
  // face pieces between an arch and a horizontal line yTop (spandrel), at z = zf
  const spandrel = (B, pts, yTop, zf) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (Math.min(y0, y1) >= yTop) continue; B.q([x0, Math.min(y0, yTop), zf], [x1, Math.min(y1, yTop), zf], [x1, yTop, zf], [x0, yTop, zf]); } };
  // a carved relief figure (standing) in half-round relief (photo 04): lathed half-sections (front half only; the back sits on the panel), so the head, shoulders,
  //   waist and hem read as rounded forms in the low sun instead of stacked slabs. P(u, y, o) maps face coordinates (u along the face, o outward) to world;
  //   kind 'm' (man: straight coat, arms down, near arm across to his partner) or 'w' (woman: fitted bodice, flared skirt); dir = side the partner stands on
  const lathe = (B, P, cu, rings, N = 7) => { // rings: [y, half-width, depth] bottom to top
    for (let r = 0; r + 1 < rings.length; r++) {
      const [y0, w0, d0] = rings[r], [y1, w1, d1] = rings[r + 1];
      for (let i = 0; i < N; i++) {
        const t0 = (i * Math.PI) / N, t1 = ((i + 1) * Math.PI) / N; // t1 is further toward -u
        B.q(P(cu + w0 * Math.cos(t1), y0, d0 * Math.sin(t1)), P(cu + w0 * Math.cos(t0), y0, d0 * Math.sin(t0)), P(cu + w1 * Math.cos(t0), y1, d1 * Math.sin(t0)), P(cu + w1 * Math.cos(t1), y1, d1 * Math.sin(t1)));
      }
    }
  };
  const southP = (zf) => (u, y, o) => [u, y, zf + o];
  const figure = (x, y0, zf, h, s = 1, kind = 'm', dir = 1, P = southP(zf)) => {
    const H = (f) => y0 + h * f, W = (v) => v * s;
    const body = kind === 'w'
      ? [[0, 0.25, 0.1], [0.04, 0.26, 0.13], [0.25, 0.23, 0.15], [0.48, 0.17, 0.15], [0.56, 0.14, 0.13], [0.64, 0.16, 0.16], [0.7, 0.17, 0.17], [0.78, 0.2, 0.12], [0.8, 0.18, 0.1]]
      : [[0, 0.21, 0.1], [0.04, 0.22, 0.13], [0.3, 0.2, 0.13], [0.52, 0.19, 0.14], [0.58, 0.2, 0.15], [0.7, 0.23, 0.16], [0.78, 0.25, 0.13], [0.8, 0.22, 0.1]];
    lathe(CS, P, x, body.map(([f, w, d]) => [H(f), W(w), W(d)]));
    lathe(CS, P, x, [[0.8, 0.06, 0.06], [0.84, 0.065, 0.07], [0.855, 0.105, 0.12], [0.9, 0.12, 0.14], [0.95, 0.11, 0.13], [0.985, 0.06, 0.09], [1.0, 0.02, 0.03]].map(([f, w, d]) => [H(f), W(w), W(d)])); // neck and head
    if (kind === 'w') lathe(CS, P, x - dir * W(0.03), [[0.9, 0.11, 0.1], [0.95, 0.12, 0.12], [1.005, 0.08, 0.08], [1.02, 0.02, 0.02]].map(([f, w, d]) => [H(f), W(w), W(d)])); // hair swept back
    for (const sd of [-1, 1]) { // arms: shoulder to hand; the man's arm toward his partner bends across at the waist
      const across = kind === 'm' && sd === dir, ua = x + sd * W(0.25);
      lathe(CS, P, ua, [[H(0.78), W(0.055), W(0.08)], [H(0.66), W(0.05), W(0.09)], [H(across ? 0.6 : 0.52), W(0.045), W(0.08)], [H(across ? 0.58 : 0.46), W(0.035), W(0.06)]], 5);
      if (across) { const y = H(0.585); lathe(CS, (u, yy, o) => P(u, yy, o + W(0.1)), x + sd * W(0.32), [[y - W(0.04), W(0.2), W(0.04)], [y + W(0.04), W(0.2), W(0.05)]], 5); } // forearm and joined hands
    }
    for (const k of kind === 'w' ? [-0.12, 0, 0.12] : [-0.07, 0.07]) lathe(CS, P, x + W(k), [[H(0.03), W(0.03), W(0.15)], [H(kind === 'w' ? 0.45 : 0.5), W(0.025), W(0.14)]], 4); // drapery folds / coat edge
  };
  return {
    tower() { // brick tower 14.2 x 15.5 m, flat top 21.5 m. Top third (photo 02 + tower-top crop, coordinator critique): thin limestone bands, an ornate band of carved vertical strips
      //   (zigzag relief) alternating long / short with pendant drops, carved plaques on the stepped corner piers, a central gablet over a carved panel; flat coping stepping up over each strip
      const { x0, x1, z0, z1, yt } = TOWER; K.setTintK(0.8); // darker tower brick (round 10)
      // one carved strip on a face: stone bar with zigzag relief, pendant drop under it, a cap stepping up over the coping
      const strip = (fb, u, yb, ytop, o = 0) => {
        fb(CS, u - 0.14, u + 0.14, yb, ytop, o, o + 0.1);
        for (let y = yb + 0.08, k = 0; y + 0.2 < ytop; y += 0.3, k++) fb(CS, u + (k % 2 ? -0.02 : -0.12), u + (k % 2 ? 0.12 : 0.02), y, y + 0.18, o + 0.1, o + 0.15);
        fb(CS, u - 0.15, u + 0.15, yb - 0.32, yb, o, o + 0.12); fb(CS, u - 0.08, u + 0.08, yb - 0.56, yb - 0.32, o, o + 0.1); fb(CS, u - 0.035, u + 0.035, yb - 0.7, yb - 0.56, o, o + 0.08);
      };
      for (const [px, pz, sx, sz] of [[x0, z0, -1, -1], [x1, z0, 1, -1], [x1, z1, 1, 1], [x0, z1, -1, 1]]) { // stepped corner piers: thin bands, flat cap, carved plaque + paired strips on both outer faces
        bx(CW, px + sx * 0.3, 12.6, pz + sz * 0.3, px - sx * 1.3, yt + 0.45, pz - sz * 1.3); bx(CS, px + sx * 0.42, 12.3, pz + sz * 0.42, px - sx * 1.42, 12.6, pz - sz * 1.42);
        for (const by of [TBELTS[0], TBELTS[3]]) bx(CS, px + sx * 0.38, by - 0.08, pz + sz * 0.38, px - sx * 1.38, by + 0.08, pz - sz * 1.38); // round 10: only the two wall bands run round the piers
        bx(CS, px + sx * 0.42, yt + 0.45, pz + sz * 0.42, px - sx * 1.42, yt + 0.65, pz - sz * 1.42);
        // the two outer faces of this pier in face coordinates: origin at the pier's outer corner, u along the face into the pier, o outward
        for (const [ax, az, dx, dz, nx, nz] of [[px + sx * 0.3, pz + sz * 0.3, 0, -sz, sx, 0], [px + sx * 0.3, pz + sz * 0.3, -sx, 0, 0, sz]]) {
          const fb = (B, u0, u1, y0, y1, o0, o1) => bx(B, ax + dx * u0 + nx * o0, y0, az + dz * u0 + nz * o0, ax + dx * u1 + nx * o1, y1, az + dz * u1 + nz * o1);
          fb(CS, 0.2, 1.4, TBELTS[3] + 0.2, yt + 0.4, 0, 0.1); // plaque
          for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) fb(CS, 0.3 + c * 0.38, 0.58 + c * 0.38, TBELTS[3] + 0.38 + r * 0.6, TBELTS[3] + 0.66 + r * 0.6, 0.1, 0.16); // carving
          for (const u of [0.45, 1.15]) strip(fb, u, TBELTS[1] + 0.25, TBELTS[3] + 0.2);
        }
      }
      // the four faces as (start, direction, outward normal, length, front)
      const faces = [[[x0, z1], [1, 0], [0, 1], x1 - x0, true], [[x1, z0], [-1, 0], [0, -1], x1 - x0, true], [[x1, z1], [0, -1], [1, 0], z1 - z0, false], [[x0, z0], [0, 1], [-1, 0], z1 - z0, false]];
      for (const [a, d, n, L, front] of faces) {
        const fb = (B, u0, u1, y0, y1, o0, o1) => bx(B, a[0] + d[0] * u0 + n[0] * o0, y0, a[1] + d[1] * u0 + n[1] * o0, a[0] + d[0] * u1 + n[0] * o1, y1, a[1] + d[1] * u1 + n[1] * o1);
        const south = front && a[1] === z1, c = L / 2;
        // round 10 (coordinator, DD02): only two pale stone bands (16.25, 19.85) under the coping; between them and below, patterned brick courses in a darker
        //   brick: a projecting soldier course with a dentil row under it (a proud header every other brick), so the crown reads brown with texture, not striped
        for (const by of [TBELTS[0], TBELTS[3]]) fb(CS, -0.02, L + 0.02, by - 0.08, by + 0.08, 0, 0.09);
        K.setTintK(0.6);
        for (const by of [TBELTS[1], TBELTS[2], 15.3]) {
          if (south && by < 16) { const hw = 0.75; fb(CW, -0.02, c - hw, by - 0.1, by + 0.1, 0, 0.04); fb(CW, c + hw, L + 0.02, by - 0.1, by + 0.1, 0, 0.04); continue; }
          fb(CW, -0.02, L + 0.02, by - 0.1, by + 0.1, 0, 0.04); // soldier course
          for (let u = 0.15; u < L - 0.1; u += 0.4) fb(CW, u, u + 0.2, by - 0.22, by - 0.13, 0, 0.035); // dentils
        }
        K.setTintK(0.8);
        const ns = Math.round((L - 3.8) / 2.2), st = (L - 3.8) / ns;
        for (let k = 0; k <= ns; k++) {
          const u = 1.9 + k * st; if (front && Math.abs(u - c) < 1.2) continue; // the gablet panel takes the centre
          strip(fb, u, k % 2 ? TBELTS[2] - 0.05 : TBELTS[0] + 0.05, yt - 0.15);
          const lift = Math.abs(u - c) < 3.2 ? 0.35 : 0; // stepped crown: the middle of each face stands 0.35 m higher
          fb(CS, u - 0.2, u + 0.2, yt - 0.15, yt + 0.42 + lift, -0.05, 0.14); // coping steps up over the strip
          fb(CS, u - 0.07, u + 0.07, yt + 0.42 + lift, yt + 0.72 + lift, 0, 0.1); fb(CS, u - 0.03, u + 0.03, yt + 0.72 + lift, yt + 0.86 + lift, 0.02, 0.08); // small finial on the step
          if (k % 2 && !(south && Math.abs(u - c) < 2.7)) { fb(CS, u - 0.12, u + 0.12, TBELTS[0] - 0.5, TBELTS[0] - 0.13, 0, 0.1); fb(CS, u - 0.06, u + 0.06, TBELTS[0] - 0.72, TBELTS[0] - 0.5, 0, 0.08); } // pendant under the lowest band
        }
        if (front) { // central gablet on the coping (front and back) over a carved panel
          const P = (u, y, o) => [a[0] + d[0] * u + n[0] * o, y, a[1] + d[1] * u + n[1] * o];
          fb(CS, c - 0.95, c + 0.95, TBELTS[3] + 0.25, yt - 0.1, 0, 0.12);
          for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) fb(CS, c - 0.8 + i * 0.42, c - 0.52 + i * 0.42, TBELTS[3] + 0.42 + r * 0.5, TBELTS[3] + 0.7 + r * 0.5, 0.12, 0.18);
          for (const o of [0.16, -0.18]) tri(CS, P(c - 1.0, yt - 0.3, o), P(c + 1.0, yt - 0.3, o), P(c, yt + 0.95, o));
          CS.q(P(c - 1.0, yt - 0.3, 0.16), P(c, yt + 0.95, 0.16), P(c, yt + 0.95, -0.18), P(c - 1.0, yt - 0.3, -0.18)); CS.q(P(c, yt + 0.95, 0.16), P(c + 1.0, yt - 0.3, 0.16), P(c + 1.0, yt - 0.3, -0.18), P(c, yt + 0.95, -0.18));
          fb(CS, c - 0.36, c + 0.36, yt + 0.05, yt + 0.55, 0.16, 0.2); // carved roundel in the gablet
          fb(CS, c - 0.1, c + 0.1, yt + 0.9, yt + 1.3, -0.08, 0.08);
        }
        // stepped crown (round 10): a raised brick parapet over the middle 6.4 m of each face with its own coping, and a corbel table under the main coping
        fb(CW, c - 3.2, c + 3.2, yt + 0.2, yt + 0.55, -0.5, 0); fb(CS, c - 3.25, c + 3.25, yt + 0.55, yt + 0.7, -0.55, 0.06);
        for (let u = 0.6; u < L - 0.5; u += 0.55) { fb(CS, u, u + 0.22, yt - 0.42, yt - 0.12, 0, 0.12); fb(CS, u + 0.04, u + 0.18, yt - 0.55, yt - 0.42, 0, 0.06); }
      }
      K.setTintK(1);
      for (const [a0, b0, a1, b1] of [[x0 - 0.12, z0 - 0.12, x1 + 0.12, z0 + 0.5], [x0 - 0.12, z1 - 0.5, x1 + 0.12, z1 + 0.12], [x0 - 0.12, z0, x0 + 0.5, z1], [x1 - 0.5, z0, x1 + 0.12, z1]]) box(CS, a0, yt - 0.12, b0, a1, yt + 0.2, b1); // flat coping
    },
    frontispiece() { // limestone frontispiece (photos 02 / 03, coordinator critique): 8.3 m wide (x 246.8..255.1) on the tower face z 301.5. Piers 1.65 m wide carrying two carved robed figures each;
      //   a wide round-headed door arch set back behind three stepped archivolt rings, fan tracery, four panelled leaves with small round-headed lights; a carved band of chevron strips
      //   running down to the arch; 6-light lancet window; band of drops; upper panel with the big arched window; wide steps with a red brick tread band; lamp pedestals
      const xL = 246.8, xR = 255.1, pL = 248.45, pR = 253.45, zT = TOWER.z1, zP = 302.4, zR = 303.6, xc = (xL + xR) / 2, ySp = 3.45, N = 16;
      const arc = (w, rise) => Array.from({ length: N + 1 }, (_, i) => { const t = Math.PI - (i * Math.PI) / N; return [xc + w * Math.cos(t), ySp + rise * Math.sin(t)]; });
      const fbar = (B, x0, y0, x1, y1, z, w) => { const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / L) * w * 0.5, ny = ((x1 - x0) / L) * w * 0.5; B.q([x0 - nx, y0 - ny, z], [x1 - nx, y1 - ny, z], [x1 + nx, y1 + ny, z], [x0 + nx, y0 + ny, z]); };
      const lancets = (xa, xb, cols, yTop, zb, h) => { const gw = (xb - xa) / cols; for (let c = 0; c < cols; c++) { const l = xa + c * gw, r = l + gw, m = (l + r) / 2, z = zb + 0.11, k = 0.2 * gw; tri(FR, [l, yTop - h, z], [l + k, yTop - h * 0.35, z], [l, yTop, z]); tri(FR, [l + k, yTop - h * 0.35, z], [m, yTop, z], [l, yTop, z]); tri(FR, [r, yTop - h, z], [r, yTop, z], [r - k, yTop - h * 0.35, z]); tri(FR, [r - k, yTop - h * 0.35, z], [r, yTop, z], [m, yTop, z]); } };
      // piers: plinth, ledge, stepped cap; above the ledge a sunk panel (raised margins) with a man and a woman in half-round relief on the front (photo 04),
      //   and a single figure on each outer side face near the front
      for (const [a, b] of [[xL, pL], [pR, xR]]) {
        box(CS, a, 0, zT, b, 10.8, zR); box(CS, a - 0.08, 0, zR - 0.1, b + 0.08, 1.15, zR + 0.08);
        box(CS, a - 0.04, 7.85, zR - 0.05, b + 0.04, 8.0, zR + 0.1);
        box(CS, a + 0.04, 10.8, zR - 0.3, b - 0.04, 11.05, zR + 0.06); box(CS, a + 0.18, 11.05, zR - 0.6, b - 0.18, 11.25, zR - 0.25);
        box(CS, a, 8.0, zR, a + 0.1, 10.8, zR + 0.15); box(CS, b - 0.1, 8.0, zR, b, 10.8, zR + 0.15); box(CS, a, 10.5, zR, b, 10.8, zR + 0.15); box(CS, a + 0.1, 8.0, zR, b - 0.1, 8.06, zR + 0.15); // panel margins
        figure(a + (b - a) * 0.29, 8.06, zR, 2.4, 1.02, 'm', 1); figure(a + (b - a) * 0.71, 8.06, zR, 2.32, 1.0, 'w', -1);
        const west = a === xL, xs = west ? a : b, sg = west ? -1 : 1; // outer side face: o along sg * x, u chosen so (u, y, o) stays right-handed
        const SP = (u, y, o) => [xs + sg * o, y, west ? u : -u];
        figure(west ? zR - 0.55 : -(zR - 0.55), 8.06, 0, 2.36, 0.95, west ? 'w' : 'm', 0, SP); // dir 0: no partner, arms down
      }
      // door: wide round-headed arch (half-width 1.95, spring 3.45, crown 4.95) 0.9 m back, behind three stepped rings; the outer ring meets the piers (crown 5.4) with a roll moulding
      const RW = [2.4, 2.25, 2.1, 1.95], RR = [1.95, 1.8, 1.65, 1.5], RZ = [zP, zP - 0.18, zP - 0.36, zP - 0.54], outer = arc(RW[0], RR[0]), roll = arc(2.5, RR[0] + 0.12);
      fz(CS, pL, 0, pR, 1.0, zP); fz(CS, pL, 1.0, xc - RW[0], ySp, zP); fz(CS, xc + RW[0], 1.0, pR, ySp, zP); spandrel(CS, roll, 7.15, zP);
      for (let i = 0; i < N; i++) { const [p0, p1, q0, q1] = [outer[i], outer[i + 1], roll[i], roll[i + 1]]; CS.q([p0[0], p0[1], zP + 0.07], [p1[0], p1[1], zP + 0.07], [q1[0], q1[1], zP + 0.07], [q0[0], q0[1], zP + 0.07]); CS.q([q0[0], q0[1], zP], [q1[0], q1[1], zP], [q1[0], q1[1], zP + 0.07], [q0[0], q0[1], zP + 0.07]); CS.q([p0[0], p0[1], zP], [p1[0], p1[1], zP], [p1[0], p1[1], zP + 0.07], [p0[0], p0[1], zP + 0.07]); }
      for (const s of [-1, 1]) box(CS, Math.min(xc + s * 2.4, xc + s * 2.5), 1.0, zP, Math.max(xc + s * 2.4, xc + s * 2.5), ySp, zP + 0.07); // roll down the jambs
      for (let j = 1; j < 4; j++) {
        const A = arc(RW[j - 1], RR[j - 1]), B = arc(RW[j], RR[j]), za = RZ[j - 1], zb = RZ[j];
        for (const s of [-1, 1]) { const xo = xc + s * RW[j - 1], xi = xc + s * RW[j]; CS.q([xo, 1.0, za], [xo, 1.0, zb], [xo, ySp, zb], [xo, ySp, za]); fz(CS, Math.min(xo, xi), 1.0, Math.max(xo, xi), ySp, zb); }
        for (let i = 0; i < N; i++) { CS.q([A[i][0], A[i][1], za], [A[i + 1][0], A[i + 1][1], za], [A[i + 1][0], A[i + 1][1], zb], [A[i][0], A[i][1], zb]); CS.q([A[i][0], A[i][1], zb], [A[i + 1][0], A[i + 1][1], zb], [B[i + 1][0], B[i + 1][1], zb], [B[i][0], B[i][1], zb]); }
      }
      const D = opening(xc - RW[3], xc + RW[3], 1.0, ySp, RR[3], 'ell', RZ[3], 0.36, 4, 1, { door: true, noSill: true }), zb = D.zb, dk = [0.11, 0.13, 0.15], LD = K.bk('lead', new MeshStandardMaterial({ color: 0x8f8b82, roughness: 0.5, metalness: 0.35 }));
      for (let i = 0; i < 4; i++) { // panelled leaves: raised lower and top panels, a small round-headed gridded light, bronze pulls
        const a = xc - RW[3] + i * 0.975, l0 = a + 0.2, l1 = a + 0.775, lc = (l0 + l1) / 2;
        // PMU interior: the middle pair stands open, swung in on their outer hinges (own glass / steel buckets, kept out of the interior carve)
        const sw = i === 1 || i === 2, pr = (B) => (sw ? swingProxy(B, i === 1 ? a : a + 0.975, zb, i === 1 ? 1 : -1) : B);
        const dr = pr(DR), ld = pr(LD), gl = sw ? pr(K.bk('glass_sw', GL.mat, true)) : GL, st = sw ? pr(K.bk('steel_sw', ST.mat)) : ST;
        box(dr, a + 0.02, 1.0, zb, a + 0.955, 3.35, zb + 0.06); box(dr, a + 0.13, 1.18, zb + 0.06, a + 0.845, 1.95, zb + 0.09); box(dr, a + 0.13, 3.12, zb + 0.06, a + 0.845, 3.26, zb + 0.09);
        box(dr, l0 - 0.05, 2.0, zb + 0.06, l1 + 0.05, 2.07, zb + 0.1); fz(gl, l0, 2.07, l1, 2.85, zb + 0.065, dk);
        for (let k = 0; k < 6; k++) { const t0 = Math.PI - (k * Math.PI) / 6, t1 = Math.PI - ((k + 1) * Math.PI) / 6; tri(gl, [lc + 0.2875 * Math.cos(t0), 2.85 + 0.17 * Math.sin(t0), zb + 0.065], [lc, 2.85, zb + 0.065], [lc + 0.2875 * Math.cos(t1), 2.85 + 0.17 * Math.sin(t1), zb + 0.065], dk); }
        // leaded glass lites (photo 03, owner review 3 Dec): a grid of small leaded panes, 4 across and 5 high under the round head, in light weathered-lead cames that
        //   read against the dark glass from the lawn, a second came following the head, and a raised moulding of the leaf's paint round the light
        { const yTop = (x, k = 0) => 2.85 + (0.17 - k) * Math.sqrt(Math.max(0, 1 - ((x - lc) / (0.2875 - k)) ** 2)), z = zb + 0.075;
          for (let c = 1; c < 4; c++) { const x = l0 + ((l1 - l0) * c) / 4; fbar(ld, x, 2.07, x, yTop(x) - 0.01, z, 0.022); }
          for (let r = 1; r < 5; r++) { const y = 2.07 + (0.78 * r) / 5; fbar(ld, l0, y, l1, y, z, 0.022); }
          for (let i = 0; i < 10; i++) { const xa = lc - 0.2 + (0.4 * i) / 10, xb = lc - 0.2 + (0.4 * (i + 1)) / 10; fbar(ld, xa, yTop(xa, 0.085) - 0.0, xb, yTop(xb, 0.085), z, 0.018); }
          box(dr, l0 - 0.045, 2.03, zb + 0.06, l0, 2.85, zb + 0.105); box(dr, l1, 2.03, zb + 0.06, l1 + 0.045, 2.85, zb + 0.105); box(dr, l0 - 0.045, 2.03, zb + 0.06, l1 + 0.045, 2.07, zb + 0.105);
          for (let i = 0; i < 10; i++) { const xa = l0 + ((l1 - l0) * i) / 10, xb = l0 + ((l1 - l0) * (i + 1)) / 10; fbar(dr, xa, yTop(xa) + 0.02, xb, yTop(xb) + 0.02, zb + 0.085, 0.045); } }
        box(st, a + (i % 2 ? 0.08 : 0.83), 1.7, zb + 0.06, a + (i % 2 ? 0.13 : 0.88), 2.2, zb + 0.13);
      }
      box(CS, xc - RW[3], 3.35, zb, xc + RW[3], 3.45, zb + 0.12); // transom
      { // fan tracery in the tympanum: glazing, outer ring, two concentric rings, radial bars, vertical mullions
        const F = arc(RW[3], RR[3]), z = zb + 0.08;
        for (let i = 0; i < N; i++) tri(GL, [F[i][0], F[i][1], zb + 0.02], [xc, ySp, zb + 0.02], [F[i + 1][0], F[i + 1][1], zb + 0.02], [0.1, 0.13, 0.15]);
        for (const [f, w] of [[1, 0.1], [0.78, 0.05], [0.5, 0.06]]) { const R2 = arc(RW[3] * f - (f === 1 ? 0.05 : 0), RR[3] * f - (f === 1 ? 0.05 : 0)); for (let i = 0; i < N; i++) fbar(CS, R2[i][0], R2[i][1], R2[i + 1][0], R2[i + 1][1], z, w); }
        for (let i = 1; i < 8; i++) { const t = Math.PI - (i * Math.PI) / 8; fbar(CS, xc + RW[3] * 0.5 * Math.cos(t), ySp + RR[3] * 0.5 * Math.sin(t), xc + RW[3] * Math.cos(t), ySp + RR[3] * Math.sin(t), z, 0.045); }
        for (const k of [-2, -1, 0, 1, 2]) { const x = xc + k * 0.39, u = (x - xc) / RW[3], yt = ySp + RR[3] * Math.sqrt(Math.max(0, 1 - u * u)); fbar(CS, x, ySp, x, yt - 0.04, z, 0.05); }
      }
      // carved band from the arch to 7.15: nine vertical chevron strips running down to the roll moulding, then a moulding
      for (let i = 0; i < 9; i++) { const x = pL + 0.32 + (i * (pR - pL - 0.64)) / 8, u = (x - xc) / 2.5, yb = ySp + (RR[0] + 0.12) * Math.sqrt(Math.max(0, 1 - u * u)) + 0.06;
        box(CS, x - 0.08, yb, zP, x + 0.08, 7.15, zP + 0.06);
        for (let y = yb + 0.06, k = 0; y + 0.16 < 7.1; y += 0.26, k++) box(CS, x + (k % 2 ? 0 : -0.11), y, zP + 0.06, x + (k % 2 ? 0.11 : 0), y + 0.16, zP + 0.11); }
      box(CS, pL, 7.15, zP - 0.02, pR, 7.35, zP + 0.12);
      // 6-light, 2-row lancet window 7.45..9.3
      const W6 = opening(249.15, 252.75, 7.45, 9.3, 0, 'flat', zP, 0.25, 6, 2, { glass: K.bk('glasslit', M.glasslit, true) }); lancets(249.15, 252.75, 6, 9.3, W6.zb, 0.32); lancets(249.15, 252.75, 6, 8.375, W6.zb, 0.24);
      fz(CS, pL, 7.35, 249.15, 9.45, zP); fz(CS, 252.75, 7.35, pR, 9.45, zP); fz(CS, 249.15, 7.35, 252.75, 7.45, zP); fz(CS, 249.15, 9.3, 252.75, 9.45, zP);
      // band of carved drops 9.45..10.8, moulding
      fz(CS, pL, 9.45, pR, 10.8, zP);
      for (let i = 0; i < 8; i++) { const x = 249.0 + (i * 3.9) / 7; box(CS, x - 0.1, 9.95, zP, x + 0.1, 10.65, zP + 0.08); box(CS, x - 0.05, 9.65, zP, x + 0.05, 9.95, zP + 0.07); box(CS, x - 0.025, 9.5, zP, x + 0.025, 9.65, zP + 0.05); }
      box(CS, pL - 0.02, 10.8, zP - 0.02, pR + 0.02, 11.0, zP + 0.12);
      // upper panel 11.0..14.3 with the big window. Round 10 (coordinator, DD02): broader (half-width 2.55), a flatter four-centred head (spring 13.6, rise 1.5),
      //   denser tracery: 11 narrow lancets in 3 tiers; warm-lit glass at dusk (TOD sunset). Its stone hood rises into the brick to just under the lowest tower band
      const uL = 247.75, uR = 254.15, yS = 14.3, bS = 13.6, bR = 1.5, bW = 2.55, GLW = K.bk('glasslit', M.glasslit, true);
      const B2 = opening(xc - bW, xc + bW, 11.3, bS, bR, 'tudor', zP, 0.25, 11, 3, { glass: GLW }); for (const yy of [bS, 11.3 + (bS - 11.3) * 2 / 3, 11.3 + (bS - 11.3) / 3]) lancets(xc - bW, xc + bW, 11, yy, B2.zb, yy === bS ? 0.42 : 0.26);
      for (let k = 1; k < 4; k++) { const x0 = xc - bW + (k * 2 * bW) / 4 - 0.6, x1 = x0 + 1.2; for (let i = 0; i < 8; i++) { const t0 = Math.PI - (i * Math.PI) / 8, t1 = Math.PI - ((i + 1) * Math.PI) / 8; fbar(FR, (x0 + x1) / 2 + 0.6 * Math.cos(t0), bS + 0.05 + 0.5 * Math.sin(t0), (x0 + x1) / 2 + 0.6 * Math.cos(t1), bS + 0.05 + 0.5 * Math.sin(t1), B2.zb + 0.12, 0.06); } } // arched tracery in the head
      fz(CS, uL, 11.0, xc - bW, yS, zP); fz(CS, xc + bW, 11.0, uR, yS, zP); fz(CS, xc - bW, 11.0, xc + bW, 11.3, zP); spandrel(CS, B2.pts, yS, zP);
      const half = bW * (1 - Math.pow((yS - bS) / bR, 1 / 0.36));
      for (const [a, b] of [[uL, xc - half], [xc + half, uR]]) CS.q([a, yS, zT], [a, yS, zP], [b, yS, zP], [b, yS, zT]); // panel top
      for (const x of [uL, uR]) CS.q([x, 11.0, zP], [x, 11.0, zT], [x, yS, zT], [x, yS, zP]); // panel sides
      for (let i = 0; i < 16; i++) { // hood: front ring + outer surface back to the tower face where it stands above the panel
        const p = (j, k) => { const u = -1 + (2 * j) / 16; return [xc + (bW + k) * u, bS + archY('tudor', u, bR + k)]; };
        const [a0, a1] = [p(i, 0), p(i + 1, 0)], [b0, b1] = [p(i, 0.3), p(i + 1, 0.3)];
        CS.q([a0[0], a0[1], zP + 0.04], [a1[0], a1[1], zP + 0.04], [b1[0], b1[1], zP + 0.04], [b0[0], b0[1], zP + 0.04]);
        if (b0[1] > yS - 0.05 || b1[1] > yS - 0.05) CS.q([b0[0], b0[1], zP + 0.04], [b1[0], b1[1], zP + 0.04], [b1[0], b1[1], zT], [b0[0], b0[1], zT]);
        if (a0[1] > yS || a1[1] > yS) CS.q([a0[0], a0[1], B2.zb], [a1[0], a1[1], B2.zb], [a1[0], a1[1], zT], [a0[0], a0[1], zT]);
      }
      // steps (photo 03, critique round 2): a broad limestone flight of 8 risers (0.125 m): a narrow top landing at the doors, 3 steps between the cheek walls and railings to a
      //   landing at 0.5 with red brick tread bands, then 4 broad steps, the lower two running on across the fronts of the tall lamp pedestals; red bands on the lower treads too
      const RB = K.bk('redband', new MeshStandardMaterial({ color: 0x8a3f2e, roughness: 0.9 })), TD = 0.42;
      box(S, xL, 0, zT, xR, 1.0, 304.0); box(S, 246.5, 0, 304.0, 248.0, 1.0, 305.26); box(S, 253.9, 0, 304.0, 255.4, 1.0, 305.26); // top landing, cheek walls
      for (let s = 0; s < 3; s++) box(S, 248.0, 0, 304.0 + s * TD, 253.9, 0.875 - s * 0.125, 304.0 + (s + 1) * TD); // 3 steps between the railings
      const zL1 = 306.7; box(S, 246.5, 0, 305.26, 255.4, 0.5, zL1); for (const z of [305.5, 306.42]) box(RB, 246.8, 0.5, z, 255.1, 0.506, z + 0.16); // landing at 0.5, red bands
      const lower = [[246.5, 255.4, 0.375], [244.6, 257.3, 0.25], [244.3, 257.6, 0.125]];
      for (let s = 0; s < 3; s++) { const [xa, xb, y] = lower[s], z0 = zL1 + s * TD; box(S, xa, 0, z0, xb, y, z0 + TD); if (s !== 1) box(RB, xa + 0.3, y, z0 + 0.2, xb - 0.3, y + 0.006, z0 + 0.34); }
      // round 3: bullnose lips (0.035 m proud, 0.045 deep) on every tread edge so each riser throws a shadow line and the flight reads as 8 steps from the lawn
      const nose = (xa, xb, y, z) => box(S, xa, y - 0.045, z, xb, y, z + 0.035);
      for (let s = 0; s < 3; s++) nose(248.0, 253.9, 0.875 - s * 0.125, 304.0 + (s + 1) * TD);
      nose(246.5, 255.4, 0.5, zL1); for (let s = 0; s < 3; s++) { const [xa, xb, y] = lower[s]; nose(xa, xb, y, zL1 + (s + 1) * TD); }
      // round 10 (coordinator, DD02 / photo 03): tall square limestone plinths at the foot of the flight, top 2.25 m (about chest-high above the top landing's
      //   neighbours), with a base course, a sunk front panel, a necking band and a two-step cap; behind each plinth the cheek runs back at landing height
      for (const [a, b] of [[244.9, 246.5], [255.4, 257.0]]) { const p1 = zL1 + TD, p0 = p1 - 1.7, ph = 2.25;
        box(CS, a, 0, 303.4, b, 1.0, p0); box(CS, a - 0.04, 1.0, 303.4, b + 0.04, 1.08, p0); // cheek at landing height
        box(CS, a, 0, p0, b, ph, p1); box(CS, a - 0.06, 0, p0 - 0.06, b + 0.06, 0.3, p1 + 0.06); box(CS, a - 0.03, ph - 0.36, p0 - 0.03, b + 0.03, ph - 0.28, p1 + 0.03);
        box(CS, a - 0.08, ph, p0 - 0.08, b + 0.08, ph + 0.14, p1 + 0.08); box(CS, a + 0.12, ph + 0.14, p0 + 0.12, b - 0.12, ph + 0.24, p1 - 0.12);
        box(CS, a + 0.25, 0.55, p1, b - 0.25, 0.6, p1 + 0.03); box(CS, a + 0.25, ph - 0.62, p1, b - 0.25, ph - 0.57, p1 + 0.03); box(CS, a + 0.25, 0.6, p1, a + 0.3, ph - 0.62, p1 + 0.03); box(CS, b - 0.3, 0.6, p1, b - 0.25, ph - 0.62, p1 + 0.03); } // lamp plinths (panel margins)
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
        // clipped box hedges (coordinator critique round 2): one squared strip per row along the bed, the rows broken into ~step*3 m lengths with small gaps
        void n; const h = 0.55 + rnd() * 0.2, y0 = curb ? 0.32 : 0.05, hw = Math.min(0.42, (along ? d : w) / rows * 0.36), seg = Math.max(2.4, step * 3);
        for (let r = 0; r < rows; r++) { const o = (r + 0.5) / rows, a0 = 0.3, a1 = L - 0.3, k = Math.max(1, Math.round((a1 - a0) / seg)), sl = (a1 - a0) / k;
          for (let i = 0; i < k; i++) { const ua = a0 + i * sl + (i ? 0.12 : 0), ub = a0 + (i + 1) * sl - (i < k - 1 ? 0.12 : 0), c = along ? z0 + o * d : x0 + o * w;
            shrubs.push(along ? [x0 + ua, c - hw, x0 + ub, c + hw, y0, h] : [c - hw, z0 + ua, c + hw, z0 + ub, y0, h]); } }
      };
      pave(201.2, 301.6, 246.4, 315.6); // SW terrace (red pavers, photo 07)
      clear.push(rectP(244.2, 301.4, 257.7, 308.05)); // the entrance flight: no lawn tufts over the lower treads (the steps solid stops at 307.2)
      bed(202.6, 308.6, 212.4, 313.8, true); bed(214.6, 308.6, 224.4, 313.8, true); bed(226.6, 308.6, 236.4, 313.8, true, 2, 1.7); bed(238.6, 309.2, 244.6, 313.8, true, 2, 1.7);
      pave(258.2, 297.0, 296.5, 311.0); // SE plaza with café tables (aerial x 262..300)
      bed(262.0, 307.2, 272.0, 310.2, true, 1, 1.4); bed(282.0, 307.2, 292.0, 310.2, true, 1, 1.4);
      pave(201.0, 190.0, 247.0, 202.6, PH); // north court (photo 08: brick court, bollards, umbrellas)
      gq(MU, 242.6, 315.8, 261.6, 321.2, 0.08); clear.push(rectP(242.6, 315.8, 261.6, 321.2)); // mulch bed under the PURDUE hedge
      for (const [x0, x1] of [[241.75, 244.85], [257.05, 260.15]]) { gq(MU, x0, 302.85, x1, 307.1, 0.075); clear.push(rectP(x0 - 0.12, 302.73, x1 + 0.12, 307.22)); // mulch beds under the step hedges, low limestone curbs
        box(CB, x0 - 0.12, 0, 302.73, x1 + 0.12, 0.16, 302.85); box(CB, x0 - 0.12, 0, 307.1, x1 + 0.12, 0.16, 307.22); box(CB, x0 - 0.12, 0, 302.85, x0, 0.16, 307.1); box(CB, x1, 0, 302.85, x1 + 0.12, 0.16, 307.1); }
      bed(199.6, 260.0, 201.3, 281.5, false, 1, 1.6); bed(199.4, 288.0, 201.0, 296.6, false, 1, 1.6); bed(199.0, 204.0, 200.6, 229.5, false, 1, 1.6); // foundation beds on the Memorial Mall (west) side
      bed(258.0, 258.6, 259.6, 275.6, false, 1, 1.8); bed(258.3, 221.0, 259.9, 244.4, false, 1, 1.8); bed(253.2, 203.5, 254.8, 219.5, false, 1, 1.8); // east side, along the courtyard walk
    },
    farMasses() { // alt/dorms-north: far-only stand-ins (the stone/brick detail buckets are near-only): frontispiece, panel, steps, porch attic, porte-cochere piers / fascia / gables, link, court walls
      box(FS, 246.8, 0, 301.5, 255.1, 11.0, 303.6); box(FS, 247.75, 11.0, 301.5, 254.15, 14.3, 302.4); box(FS, 244.9, 0, 303.6, 257.0, 1.0, 307.12); box(FS, 244.6, 0, 307.12, 257.3, 0.125, 307.96); box(FS, 201.2, 3.6, 297.2, 226.5, 4.45, 301.6);
      for (const [px, pz] of PIERS) box(FS, px, 0, pz, px + PS, PORTE.yE, pz + PS);
      box(FS, PORTE.x0, PORTE.yF, PORTE.z0, PORTE.x1, PORTE.yE, PORTE.z1); box(FS, 296.3, 3.35, 254.4, PORTE.x0, 3.75, 260.6);
      for (const xf of [PORTE.x0, PORTE.x1]) tri(FS, [xf, PORTE.yE, PORTE.z0], [xf, PORTE.yE, PORTE.z1], [xf, PORTE.yR, PORTE.zc]);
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
      // alt/dorms-north round 9 (photo 08, top-down): the north / east service roofs. Limestone coping on the 0.6 m parapets; on the 8.4 m east court roof two packaged
      //   rooftop units (grey-beige casings, louvre bands, dark fan discs in steel rings) on steel curbs, a supply duct on stands between them, a condenser, a roof hatch and
      //   vent stacks; on the 3.4 m pavilion two small condensers and vent pipes; on the north bay an exhaust fan and hatch
      const cyl = (B, cx, cz, r, y0, y1, n = 10, top = true) => { for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, p = [cx + Math.cos(a0) * r, cz + Math.sin(a0) * r], q = [cx + Math.cos(a1) * r, cz + Math.sin(a1) * r];
        B.q([p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], B.c ? tint() : undefined, [[i / n, 0], [i / n, 1], [(i + 1) / n, 1], [(i + 1) / n, 0]]); if (top) B.q([cx, y1, cz], [q[0], y1, q[1]], [p[0], y1, p[1]], [p[0], y1, p[1]], B.c ? tint() : undefined); } };
      for (const id of ['east-court-roof', 'east-court-low', 'north-bay']) { const b = BAYS.find((q) => q.id === id), y = b.h + 0.6, w = 0.17;
        box(CS, b.x0 - w, y, b.z0 - w, b.x1 + w, y + 0.12, b.z0 + w); box(CS, b.x0 - w, y, b.z1 - w, b.x1 + w, y + 0.12, b.z1 + w); box(CS, b.x0 - w, y, b.z0 + w, b.x0 + w, y + 0.12, b.z1 - w); box(CS, b.x1 - w, y, b.z0 + w, b.x1 + w, y + 0.12, b.z1 - w); }
      const rtu = (x0, z0, x1, z1, h, fans) => { const y = 8.4; box(ST, x0 - 0.1, y, z0 - 0.1, x1 + 0.1, y + 0.35, z1 + 0.1); box(FR, x0, y + 0.35, z0, x1, y + h, z1); box(FR, x0 - 0.04, y + h, z0 - 0.04, x1 + 0.04, y + h + 0.06, z1 + 0.04);
        for (const yy of [0.6, 0.85, 1.1]) if (yy < h - 0.2) { box(DK, x0 - 0.02, y + yy, z0 + 0.25, x0, y + yy + 0.1, z1 - 0.25); box(DK, x1, y + yy, z0 + 0.25, x1 + 0.02, y + yy + 0.1, z1 - 0.25); } // louvre bands
        for (const [fx, fz] of fans) { cyl(ST, fx, fz, 0.62, y + h + 0.06, y + h + 0.2, 12, false); cyl(DK, fx, fz, 0.55, y + h + 0.06, y + h + 0.12, 12); box(ST, fx - 0.04, y + h + 0.13, fz - 0.56, fx + 0.04, y + h + 0.17, fz + 0.56); box(ST, fx - 0.56, y + h + 0.13, fz - 0.04, fx + 0.56, y + h + 0.17, fz + 0.04); } };
      rtu(249.5, 223, 252.5, 229, 1.5, [[251, 224.6], [251, 227.4]]); rtu(249.5, 233, 252.2, 240, 1.7, [[250.85, 235], [250.85, 238]]);
      box(ST, 254.2, 8.4, 226, 256.8, 9.5, 227.4); cyl(DK, 255.5, 226.7, 0.5, 9.5, 9.56, 12); cyl(ST, 255.5, 226.7, 0.56, 9.5, 9.62, 12, false); // condenser
      box(ST, 250.6, 9.95, 229, 251.4, 10.45, 233); for (const z of [230, 232]) box(ST, 250.9, 8.4, z - 0.05, 251.1, 9.95, z + 0.05); // supply duct on stands
      box(FR, 254.4, 8.4, 238.4, 255.4, 8.75, 239.4); box(DK, 254.45, 8.75, 238.45, 255.35, 8.8, 239.35); // roof hatch
      for (const [x, z, h] of [[256.4, 231, 1.1], [253.2, 242.6, 0.9], [248.6, 231.5, 1.3]]) { cyl(ST, x, z, 0.09, 8.4, 8.4 + h, 8); cyl(ST, x, z, 0.2, 8.4 + h, 8.4 + h + 0.08, 8); }
      for (const [x, z] of [[249.6, 268], [249.6, 271.4]]) { box(ST, x - 0.6, 3.4, z - 0.6, x + 0.6, 4.25, z + 0.6); cyl(DK, x, z, 0.45, 4.25, 4.3, 10); } // pavilion condensers
      for (const [x, z] of [[255.2, 262], [255.8, 273]]) { cyl(ST, x, z, 0.07, 3.4, 4.3, 8); cyl(ST, x, z, 0.16, 4.3, 4.36, 8); }
      box(ST, 211.8, 8.2, 199, 213.2, 8.65, 200.4); cyl(ST, 212.5, 199.7, 0.45, 8.65, 9.1, 10); cyl(DK, 212.5, 199.7, 0.5, 9.1, 9.16, 10); // north bay exhaust fan
      box(FR, 213.8, 8.2, 200.4, 214.7, 8.5, 201.3); box(DK, 213.85, 8.5, 200.45, 214.65, 8.54, 201.25);
      void CU;
    },
    porte() { // Union Club porte-cochere on Grant St (photos 05 / 06, coordinator critique round 2): a projecting gabled brick mass straddling the north-south drive on four chunky
      //   1.25 m brick piers (limestone base courses); a deep limestone frieze 3.75..4.95 all round (THE UNION CLUB carved on the east and south faces, in props), brick above with a
      //   stone band at 5.55 and a stone eave band; brick east / west gables with a stone band at 8.3, raked coping, kneelers and a finial; slate gable roof, ridge 10.3 m east-west;
      //   flat link canopy to the club doors; cobble drive, walk, yellow curb, raised concrete strip
      const { x0, x1, z0, z1, zc, yF, yB, yE, yG, yR } = PORTE, xa = 296.3, iw0 = x0 + PS, iw1 = x1 - PS, hz = (z1 - z0) / 2, sx = 1 / 3.6;
      const ringB = (B, y0, y1, o, t) => { box(B, x0 - o, y0, z0 - o, x1 + o, y1, z0 - o + t); box(B, x0 - o, y0, z1 + o - t, x1 + o, y1, z1 + o); box(B, x0 - o, y0, z0 - o + t, x0 - o + t, y1, z1 + o - t); box(B, x1 + o - t, y0, z0 - o + t, x1 + o, y1, z1 + o - t); };
      for (const [px, pz] of PIERS) { box(CW, px, -1.5, pz, px + PS, yF, pz + PS); box(CS, px - 0.05, -1.5, pz - 0.05, px + PS + 0.05, 0.85, pz + PS + 0.05); box(CS, px - 0.07, 0.85, pz - 0.07, px + PS + 0.07, 0.97, pz + PS + 0.07); }
      ringB(CS, yF, yB, 0.04, 0.55); box(CS, x0 - 0.08, yF - 0.02, z0 - 0.08, x1 + 0.08, yF + 0.1, z1 + 0.08); // limestone frieze with a soffit moulding
      ringB(CW, yB, yE, 0, 0.5); ringB(CS, 5.55, 5.75, 0.05, 0.2); ringB(CS, yE - 0.12, yE + 0.12, 0.14, 0.3); // brick, stone band, eave band
      box(CS, iw0 - 0.3, yF - 0.04, z0 + 0.5, iw1 + 0.3, yF, z1 - 0.5); // soffit over the drive
      for (const [xf, s] of [[x1, 1], [x0, -1]]) { // brick gables, stone band, raked coping, kneelers, apex finial
        const P = (y, z, o = 0) => [xf + s * o, y, z], uv = (p) => [p[2] * sx, p[1] * sx], g = [P(yE, z0), P(yE, z1), P(yR, zc)], hw = (y) => (hz * (yR - y)) / (yR - yE);
        CW.q(g[0], g[1], g[2], g[2], tint(), [g[0], g[1], g[2], g[2]].map(uv));
        bx(CS, xf - s * 0.02, yG - 0.1, zc - hw(yG + 0.1), xf + s * 0.07, yG + 0.1, zc + hw(yG + 0.1)); // gable stone band
        for (const t of [-1, 1]) { const zA = zc + t * (hz + 0.15), yA = yE + 0.05, yB2 = yR + 0.25, o = 0.12; CS.q(P(yA - 0.32, zA, o), P(yB2 - 0.32, zc, o), P(yB2, zc, o), P(yA, zA, o)); CS.q(P(yA, zA, o), P(yB2, zc, o), P(yB2, zc, -0.45), P(yA, zA, -0.45));
          bx(CS, xf - s * 0.4, yE - 0.12, zc + t * (hz + 0.18), xf + s * 0.16, yE + 0.45, zc + t * (hz - 0.45)); } // rake coping (front + top) and kneeler
        bx(CS, xf - s * 0.1, yR + 0.2, zc - 0.17, xf + s * 0.14, yR + 0.75, zc + 0.17); pyramid(CS, xf + s * 0.02, zc, 0.2, yR + 0.75, yR + 1.05); // finial
      }
      for (const t of [-1, 1]) { const ze = zc + t * (hz + 0.4), L = Math.hypot(hz + 0.4, yR - yE); SL.q([x0 - 0.06, yE + 0.1, ze], [x1 + 0.06, yE + 0.1, ze], [x1 + 0.06, yR, zc], [x0 - 0.06, yR, zc], null, [[0, 0], [x1 - x0, 0], [x1 - x0, L], [0, L]]); DK.q([x0 - 0.06, yE + 0.08, ze], [x1 + 0.06, yE + 0.08, ze], [x1 + 0.06, yE + 0.08, zc + t * (hz + 0.14)], [x0 - 0.06, yE + 0.08, zc + t * (hz + 0.14)]); }
      box(DK, x0, yR - 0.04, zc - 0.12, x1, yR + 0.1, zc + 0.12); // ridge
      // flat link canopy from the club doors to the porte, and the dark recessed glass entry on the low east block
      box(CS, xa, 3.35, 254.4, x0, 3.75, 260.6); box(FL, xa, 3.75, 254.5, x0, 3.8, 260.5);
      PL.q([296.34, 0, 260.7], [296.34, 0, 254.3], [296.34, 3.06, 254.3], [296.34, 3.06, 260.7]); for (let i = 0; i < 4; i++) GL.q([296.38, 0.05, 259.5 - i * 1.02], [296.38, 0.05, 258.56 - i * 1.02], [296.38, 2.8, 258.56 - i * 1.02], [296.38, 2.8, 259.5 - i * 1.02], [0.16, 0.2, 0.22]);
      for (let i = 0; i <= 4; i++) box(ST, 296.36, 0, 259.53 - i * 1.02 - 0.04, 296.44, 2.85, 259.53 - i * 1.02 + 0.04); box(ST, 296.36, 2.8, 255.4, 296.44, 2.88, 259.6);
      { // skylight on the low east wing's slate roof, south of the porte-cochere (DD33): a framed 5-pane strip on the east slope
        const sl = (t, z) => [296.75 - t * 2.45, 4.6 + t * 2.0, z], nO = (p, o) => [p[0] + 0.632 * o, p[1] + 0.775 * o, p[2]];
        const t0 = 0.3, t1 = 0.86, za = 244.2, zb = 250.6; PL.q(nO(sl(t0, za), 0.06), nO(sl(t1, za), 0.06), nO(sl(t1, zb), 0.06), nO(sl(t0, zb), 0.06));
        for (const [ta, tb, zz0, zz1] of [[t0, t0 + 0.04, za, zb], [t1 - 0.04, t1, za, zb]]) ST.q(nO(sl(ta, zz0), 0.12), nO(sl(tb, zz0), 0.12), nO(sl(tb, zz1), 0.12), nO(sl(ta, zz1), 0.12));
        for (let k = 0; k < 5; k++) { const zz0 = za + 0.12 + k * 1.26, zz1 = zz0 + 1.14; GL.q(nO(sl(t0 + 0.05, zz0), 0.1), nO(sl(t1 - 0.05, zz0), 0.1), nO(sl(t1 - 0.05, zz1), 0.1), nO(sl(t0 + 0.05, zz1), 0.1), glassCol()); }
      }
      // concrete planter wall on the Grant St kerb with end posts (photo 05)
      box(CN, 309.2, 0, 251.5, 309.75, 0.85, 263.5); for (const z of [251.2, 263.8]) box(CN, 309.15, 0, z - 0.28, 309.8, 1.25, z + 0.28);
      // drive (photo 06): grey cobble pavers between the pier lines from the north court to the south, the walk to the club doors, yellow curb, raised concrete strip to the planter wall; all draped
      const gq = (B, xA, zA, xB, zB, y) => { const nx = Math.ceil((xB - xA) / 2), nz = Math.ceil((zB - zA) / 2);
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = xA + ((xB - xA) * i) / nx, b = xA + ((xB - xA) * (i + 1)) / nx, c = zA + ((zB - zA) * j) / nz, d = zA + ((zB - zA) * (j + 1)) / nz;
          B.q([a, y, d], [b, y, d], [b, y, c], [a, y, c], undefined, [[a * 0.5, d * 0.5], [b * 0.5, d * 0.5], [b * 0.5, c * 0.5], [a * 0.5, c * 0.5]]); } };
      gq(PC, iw0, 228, iw1, 279, 0.05); gq(PC, xa + 0.1, 246, iw0, 266, 0.07); gq(CN, iw1 + 0.3, 228, 309.15, 279, 0.2);
      for (let z = 228; z < 279 - 0.01; z += 2) box(CY, iw1, 0, z, iw1 + 0.3, 0.2, Math.min(279, z + 2));
      clear.push(rectP(xa, 226, 309.8, 281));
    },
    props(g) {
      const lamp = new MeshStandardMaterial({ color: 0xfff6e4, emissive: 0xffe9c0, emissiveIntensity: 0.35, roughness: 0.3 }), dark = new MeshStandardMaterial({ color: 0x151515, roughness: 0.55, metalness: 0.4 });
      const bins = new Map(), sbins = new Map(); let tgt = bins; // one merged mesh per material (draw budget); sbins = ground-standing site props, draped on the terrain in build()
      const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = geo.index ? geo.toNonIndexed() : geo.clone(); if (rx || ry || rz) q.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz))); q.translate(x, y, z); if (!tgt.has(mat)) tgt.set(mat, []); tgt.get(mat).push(q); };
      // three-globe cast-iron lamps on the step pedestals (tour photo / DD02): fluted post, cross arm, two side globes, top globe
      const post = new CylinderGeometry(0.07, 0.11, 2.9, 10).translate(0, 1.45, 0), base = new CylinderGeometry(0.2, 0.25, 0.35, 10).translate(0, 0.17, 0), arm = new BoxGeometry(0.95, 0.06, 0.06).translate(0, 2.35, 0);
      const g1 = new SphereGeometry(0.27, 14, 10), g2 = new SphereGeometry(0.2, 12, 8), cup = new CylinderGeometry(0.1, 0.06, 0.18, 8);
      const LY = 2.49, LD = LY - 1.75, LZ = 306.27; // round 10: on the tall plinths (top 2.49, centre z 306.27)
      for (const [x, z] of [[245.7, LZ], [256.2, LZ]]) { add(base, dark, x, LY, z); add(post, dark, x, LY, z); add(arm, dark, x, LY, z); add(g1, lamp, x, 4.97 + LD, z); add(cup, dark, x, 4.67 + LD, z); add(arm, dark, x, LY, z, 0, Math.PI / 2, 0); for (const s of [-1, 1]) { add(g2, lamp, x + s * 0.45, 4.34 + LD, z); add(cup, dark, x + s * 0.45, 4.12 + LD, z); add(g2, lamp, x, 4.34 + LD, z + s * 0.45); add(cup, dark, x, 4.12 + LD, z + s * 0.45); } } // alt/dorms-north: 5-globe candelabra (photo 03)
      const pole = new CylinderGeometry(0.05, 0.08, 4.2, 8).translate(0, 2.1, 0), glob = new SphereGeometry(0.2, 10, 8).translate(0, 4.4, 0), cone = new ConeGeometry(0.2, 0.3, 8).translate(0, 4.7, 0);
      for (const [x, z, sp] of [[236, 303.2, 1], [210, 303.2, 1], [309.6, 249.0], [309.6, 266.5]]) { tgt = sp ? sbins : bins; for (const [geo, mat] of [[pole, dark], [glob, lamp], [cone, dark]]) add(geo, mat, x, 0, z); } tgt = bins;
      // porte-cochere flags (DD33, photo 05): Purdue (south), United States (centre, mounted on the stone band and rising past the apex), Indiana (north), on poles leaning out from the east face
      const fm = new MeshStandardMaterial({ map: flagsTexture(), side: DoubleSide, roughness: 0.8 }), steel = new MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.8, roughness: 0.3 }), xF = PORTE.x1 + 0.08;
      for (const [z, y0, len, row, lean, tilt] of [[PORTE.zc - 3.3, 4.45, 5.0, 2, -0.2, -0.22], [PORTE.zc, 5.75, 6.6, 0, 0, -0.12], [PORTE.zc + 3.3, 4.45, 5.0, 1, 0.2, -0.22]]) {
        const tip = new Vector3(0, len, 0).applyEuler(new Euler(lean, 0, tilt)); add(new CylinderGeometry(0.03, 0.045, len, 6).translate(0, len / 2, 0), steel, xF, y0, z, lean, 0, tilt);
        add(new BoxGeometry(0.12, 0.3, 0.12), dark, xF, y0 + 0.1, z); add(new SphereGeometry(0.06, 8, 6), steel, xF + tip.x, y0 + tip.y + 0.05, z + tip.z);
        const fg = new PlaneGeometry(1.5, 0.95), uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (2 - row) / 3 + uv.getY(i) / 3); fg.translate(0.78, -0.5, 0);
        add(fg, fm, xF + tip.x + 0.02, y0 + tip.y - 0.05, z + tip.z, 0, z < 257 ? Math.PI / 2 + 0.5 : z > 258 ? Math.PI / 2 - 0.5 : Math.PI / 2 + 0.1, 0);
      }
      // THE UNION CLUB carved into the limestone frieze: east face to Grant St (photo 05) and the south face over the drive (photo 06)
      const ltm = new MeshStandardMaterial({ map: lettersTexture(), transparent: true, alphaTest: 0.25, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
      add(new PlaneGeometry(6.1, 0.62), ltm, PORTE.x1 + 0.055, 4.36, PORTE.zc, 0, Math.PI / 2, 0); add(new PlaneGeometry(5.6, 0.58), ltm, (PORTE.x0 + PORTE.x1) / 2, 4.36, PORTE.z1 + 0.055, 0, 0, 0);
      // wall lanterns on the piers' drive faces (photo 06): glowing glass body, dark cap, finial and wall bracket
      { const lb = new BoxGeometry(0.26, 0.38, 0.26), lc = new ConeGeometry(0.22, 0.16, 4).rotateY(Math.PI / 4), lf = new BoxGeometry(0.3, 0.05, 0.3), lk = new BoxGeometry(0.05, 0.05, 0.3), lp = new BoxGeometry(0.035, 0.4, 0.035), y = 3.0;
        for (const [z, s] of [[PORTE.z1 + 0.05, 1], [PORTE.z0 - 0.05, -1]]) for (const x of [PORTE.x0 + PS / 2, PORTE.x1 - PS / 2]) { add(lb, lamp, x, y, z + s * 0.17); add(lf, dark, x, y - 0.21, z + s * 0.17); add(lc, dark, x, y + 0.27, z + s * 0.17); add(lk, dark, x, y + 0.05, z + s * 0.02); for (const [ox, oz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) add(lp, dark, x + ox, y, z + s * 0.17 + oz); } }
      // low black picket rail along the drive's east edge (photo 05), continuous past the porte-cochere; site props so it drapes, one bay per segment
      const pick = (xa, ya, za, xb, yb, zb, h, sp) => { // straight picket rail: posts at the ends, top and bottom rails, vertical pickets
        const dx = xb - xa, dz = zb - za, dy = yb - ya, Lh = Math.hypot(dx, dz), L = Math.hypot(Lh, dy), ry = Math.atan2(-dz, dx), rz = Math.atan2(dy, Lh), mx = (xa + xb) / 2, my = (ya + yb) / 2, mz = (za + zb) / 2;
        add(new BoxGeometry(L, 0.05, 0.05), dark, mx, my + h, mz, 0, ry, rz); add(new BoxGeometry(L, 0.035, 0.035), dark, mx, my + 0.14, mz, 0, ry, rz);
        const n = Math.max(1, Math.round(Lh / sp)); for (let k = 1; k < n; k++) { const t = k / n; add(new BoxGeometry(0.022, h - 0.14, 0.022), dark, xa + dx * t, ya + dy * t + (h + 0.14) / 2, za + dz * t); } };
      const rpost = new BoxGeometry(0.07, 1, 0.07), rball = new SphereGeometry(0.05, 8, 6), rp = (x, y, z, h) => { add(rpost.clone().scale(1, h + 0.08, 1).translate(0, (h + 0.08) / 2, 0), dark, x, y, z); add(rball, dark, x, y + h + 0.12, z); };
      tgt = sbins; for (let z = 229; z < 278 - 0.01; z += 1.6) { const zb = Math.min(278, z + 1.6); rp(308.8, 0.2, z, 0.75); pick(308.8, 0.2, z, 308.8, 0.2, zb, 0.75, 0.16); } rp(308.8, 0.2, 278, 0.75); tgt = bins;
      // black picket handrails down the entrance flight and round the upper landing's drop to the lower landing (photo 03)
      for (const [x, xo] of [[248.15, 246.85], [253.75, 255.05]]) { rp(x, 1.0, 303.65, 0.9); rp(x, 1.0, 304.0, 0.9); rp(x, 0.5, 305.3, 0.9); rp(xo, 1.0, 305.1, 0.9);
        pick(x, 1.0, 303.65, x, 1.0, 304.0, 0.9, 0.13); pick(x, 1.0, 304.0, x, 0.5, 305.3, 0.9, 0.13); pick(xo, 1.0, 305.1, x, 1.0, 305.1, 0.9, 0.13); }
      // ----- alt/dorms-north: terrace furniture, pergola, shrubs, bollards, bins (all site props) -----
      tgt = sbins;
      const leaf = M.hedge, metal = new MeshStandardMaterial({ color: 0x1d1f1e, roughness: 0.5, metalness: 0.5 }), canvas = new MeshStandardMaterial({ color: 0xd2bf98, roughness: 0.9, side: DoubleSide }), binm = new MeshStandardMaterial({ color: 0x23302a, roughness: 0.6 });
      // clipped box hedges and topiary (coordinator critique round 2, replacing the lumpy blobs): a squared body and a slightly inset crown, leaf texture on world-metre uvs
      const hbox = (xa, ya, za, xb, yb, zb) => { const q = new BoxGeometry(xb - xa, yb - ya, zb - za).toNonIndexed(); q.translate((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2);
        const p = q.attributes.position, nn = q.attributes.normal, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv.setXY(i, ay > 0.5 ? p.getX(i) : ax > 0.5 ? p.getZ(i) : p.getX(i), ay > 0.5 ? p.getZ(i) : p.getY(i)); }
        if (!tgt.has(leaf)) tgt.set(leaf, []); tgt.get(leaf).push(q); };
      const clipped = (xa, za, xb, zb, y0, h) => { const k = Math.min(0.07, (xb - xa) / 6, (zb - za) / 6); hbox(xa, y0, za, xb, y0 + h - 0.09, zb); hbox(xa + k, y0 + h - 0.09, za + k, xb - k, y0 + h, zb - k); };
      const shrub = (x, z, r, y0, sy = 0.9) => clipped(x - r, z - r, x + r, z + r, y0, r * 2 * sy);
      for (const [xa, za, xb, zb, y0, h] of shrubs) clipped(xa, za, xb, zb, y0, h);
      // black steel pergola with vine-clad columns along front-high (photo 07: x 227..244, posts 4.6 m out from the wall)
      const zp = 306.2, px = [227.6, 230.3, 233.0, 235.7, 238.4, 241.1]; // owner review 3 Dec: the post at 243.6 is dropped so the step hedge has room
      for (const x of px) { add(new BoxGeometry(0.62, 3.3, 0.62), leaf, x, 1.65, zp); add(new BoxGeometry(0.1, 0.2, 4.7), metal, x, 3.5, zp - 2.3); clipped(x - 0.4, zp - 0.4, x + 0.4, zp + 0.4, 3.0, 0.5); clipped(x - 0.5, zp - 0.5, x + 0.5, zp + 0.5, 0.05, 0.62); }
      add(new BoxGeometry(px[px.length - 1] - px[0] + 0.6, 0.22, 0.14), metal, (px[0] + px[px.length - 1]) / 2, 3.42, zp);
      for (let x = 228.9; x < px[px.length - 1]; x += 0.9) add(new BoxGeometry(0.05, 0.08, 4.6), metal, x, 3.64, zp - 2.3);
      // clipped box hedges either side of the main entrance flight (owner review 3 Dec), beside the lamp pedestals, about 0.95 m high, each in a mulch bed with a stone curb
      for (const [xa, xb] of [[241.9, 244.75], [257.15, 260.0]]) clipped(xa, 303.0, xb, 306.95, 0.075, 0.95);
      // café tables (round tops, pedestal, chairs) on the terrace and the SE plaza; umbrellas out in the open
      const top = new CylinderGeometry(0.42, 0.42, 0.04, 14), stem = new CylinderGeometry(0.04, 0.04, 0.72, 6), foot = new CylinderGeometry(0.28, 0.3, 0.04, 10), seat = new BoxGeometry(0.44, 0.04, 0.44), back = new BoxGeometry(0.44, 0.42, 0.04), leg = new BoxGeometry(0.03, 0.45, 0.03);
      const umb = new ConeGeometry(1.45, 0.5, 8, 1, true), upole = new CylinderGeometry(0.025, 0.025, 2.5, 6);
      const table = (x, z, um, y0 = 0.06) => { add(top, metal, x, y0 + 0.74, z); add(stem, metal, x, y0 + 0.38, z); add(foot, metal, x, y0 + 0.02, z);
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + x, cx = x + Math.cos(a) * 0.72, cz = z + Math.sin(a) * 0.72; add(seat, metal, cx, y0 + 0.45, cz, 0, -a, 0); add(back, metal, cx + Math.cos(a) * 0.22, y0 + 0.68, cz + Math.sin(a) * 0.22, 0, Math.PI / 2 - a, 0); for (const [lx, lz] of [[-0.18, -0.18], [0.18, 0.18], [-0.18, 0.18], [0.18, -0.18]]) add(leg, metal, cx + lx, y0 + 0.22, cz + lz); }
        if (um) { add(upole, metal, x, y0 + 1.25, z); add(umb, canvas, x, y0 + 2.45, z); } };
      for (const [x, z] of [[229.2, 303.9], [232.4, 304.3], [239.4, 303.9]]) table(x, z, false); // (the table at 242.2 went: the step hedge stands there now)
      for (const [x, z] of [[264.5, 303.6], [269.8, 304.6], [286.2, 304.2], [291.6, 303.4], [277.5, 305.6]]) table(x, z, true);
      for (const [x, z] of [[218, 195.4], [228.5, 194.6], [238.6, 195.6]]) table(x, z, true);
      // bollards round the north court (photo 08) and bins by the porch door
      const stoneM = new MeshStandardMaterial({ color: 0xc9bc9f, roughness: 0.85 }), boll = new CylinderGeometry(0.2, 0.2, 0.85, 10), bcap = new CylinderGeometry(0.24, 0.24, 0.12, 10), pot = new CylinderGeometry(0.55, 0.42, 0.7, 12); // photo 08: limestone bollards, round planters
      for (let x = 202.4; x < 246.5; x += 3.6) { add(boll, stoneM, x, 0.48, 190.4); add(bcap, stoneM, x, 0.96, 190.4); }
      for (const [x, z] of [[214.5, 197.6], [223.2, 196.8], [233.6, 197.6], [243.4, 196.8]]) { add(pot, stoneM, x, 0.41, z); shrub(x, z, 0.36, 0.74, 0.8); }
      const bin = new CylinderGeometry(0.3, 0.3, 0.95, 12); for (const [x, z] of [[213.0, 302.5], [213.8, 302.5], [243.9, 308.5]]) add(bin, binm, x, 0.54, z);
      for (const [B, isSite] of [[bins, false], [sbins, true]]) for (const [mat, gs] of B) { const m = new Mesh(mergeGeometries(gs), mat); m.castShadow = mat === dark || mat === steel || mat === metal || mat === leaf; m.receiveShadow = true; g.add(m); if (isSite) site.push(m); }
      void Color; void FL;
    },
  };
}
