// Hotspot `potr`: A.A. Potter Engineering Center (OSM way/117147170, 1970s; Siegesmund Engineering Library inside), generated in code.
// build(G, zone) -> { id, group, solids, update, stats, view, clear, boxes }.
// Read from reference/alt/potr/ (Purdue CoE + Flickr SE-corner photos 2009-2013, the Centennial Mall photo of the SW corner)
// and Esri ortho crops (scratch only), LiDAR (data/pilot/roofs.json) for heights:
//  - a 4-storey block (fascia top 13.7 m) whose long faces are a buff precast "egg crate": deep vertical fins on a 1.52 m
//    module from the 4.8 m band to the 12.9 m fascia, two projecting ledges, small dark clerestory windows tucked under each
//    ledge, a plain fascia with panel joints over the fins and a precast band over a recessed brick ground floor with tall
//    dark windows between brick piers;
//  - red-brown brick masses rising ~0.8 m above the fascia: the SE stair tower (narrow U with a semicircular south end), the
//    end block behind the SE entrance canopy (2 small windows), the matching north tower, and the SW wing round the
//    precast window stack in the corner notch;
//  - brick penthouses with louvres and a field of exhaust fans on the flat roof, the glazed library pavilion on the west
//    (no photos: guessed from the striped roof in the ortho) and a one-storey service annex on the north-west;
//  - site: the current semicircular plaza round the SE tower (mulch ring, curved steps, ramp; ortho), the raised brick bed
//    along the south recess, the small dark-roofed pavilion, Centennial Mall pavers, east foundation bed, north service yard.
// Coordinates: campus frame (x east, z south, y up), y 0 = grade (LiDAR ground 189.5 m).
import { Group, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, Color, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildWalkTrees } from '../env/trees.js';
import { MATS, PROTO } from '../env/furniture.js';
import { Buf, fillPoly, ribbon, std, tex, rng } from './lib/common.js';
import { canvasTex, makeFace, fq, fRevS, fRevY, fBox, aBox, rBox, xBox, tube, vCyl, blob, lodPump, sumTris } from './lib/g7-extras-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/potr.json';

const ID = 'potr';
const C = [141, -26], FAR = 260;
const FFL = 0.9, GB = 4.3, BAND = 4.8, FAS = 12.9, TOP = 13.7, ROOF = 13.45, TOWER = 14.5;
const D = 0.55, MOD = 1.52, FW = 0.24, GW = -0.35, LED = 0.2, UP = 0.45; // fin depth, module, fin width, ground wall plane, ledge, SE plaza level
const WR = [[6.6, 7.45], [9.75, 10.6]]; // clerestory window rows (tops = ledge undersides)
const KB = [1 / 1.6256, 1 / 1.625]; // modular brick tile 8 x 24 courses
const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
const O = [158.7, 0.7]; // SE tower semicircle centre

// main footprint (OSM, SE canopy notch removed: the end block face is z -4.5) with facade zones per edge [s0, s1, type, ground]
// type F fin facade, B brick to the fascia, R/T brick to the tower top, S precast window stack, E vestibule + stack
// ground g windows, b blank, w small windows, e SE entrance, d doors
const DEF = [
  [[116.7, -43.7], [[0, -6.5, 'F', 'g'], [-6.5, 0, 'B', 'g']]], // west face (library pavilion against the north part)
  [[116.7, 2], 'Bb'], [[117.5, 2], [[0, 1.5, 'S', 'g'], [1.5, 0, 'B', 'b']]], [[117.5, 5.2], 'Bb'], [[126.8, 5.2], 'Bb'], [[126.8, 5.9], 'E'], [[130.9, 5.9], 'Bb'], [[130.9, 5.1], 'Bb'],
  [[133.7, 5.1], 'Bg'], [[133.7, -4.3], 'Fg'], // south recess
  [[156.3, -4.3], 'Rb'], ...arc(O[0], O[1], 2.4, Math.PI, 0, 12).map((p, i) => [p, i === 10 ? 'Rw' : 'Rb']), // SE tower (2 slit windows facing ESE), west flank + round end (+ east flank)
  [[161.1, -4.5], 'Te'], // end block face behind the canopy
  [[166.9, -4.5], [[0, 1.5, 'T', 'b'], [1.5, 0, 'F', 'g']]], // east face
  [[166.7, -54.2], 'Bb'], [[165.2, -54.2], 'Td'], [[165.2, -57.1], 'Tb'],
  [[160.9, -57.1], 'Rb'], ...arc(158.5, -59.6, 2.4, 0, -Math.PI, 12).map((p) => [p, 'Rb']), // north tower
  [[156.1, -54.7], 'Fg'], // north face
  [[128.9, -54.6], 'Bb'], [[126.3, -54.6], 'Bg'], [[126.3, -43.7], 'Fb'],
];
const MAIN = DEF.map((d) => d[0]);
const SE_MASS = [[156.3, -10], [156.3, -4.3], ...arc(O[0], O[1], 2.4, Math.PI, 0, 12), [161.1, -4.5], [166.9, -4.5], [166.9, -6], [161.1, -6], [161.1, -10]];
const N_MASS = [[156.1, -50], [156.1, -54.7], ...arc(158.5, -59.6, 2.4, -Math.PI, 0, 12), [160.9, -57.1], [165.2, -57.1], [165.2, -54.2], [165.2, -50]];
const LIB = [[108.8, -49.8], [114.9, -49.8], [114.9, -43.7], [116.7, -43.7], [116.7, -22.8], [108.8, -22.8]];
const ANNEX = [[114.9, -49.1], [126.3, -49.1], [126.3, -43.7], [114.9, -43.7]];
const PAV = [[138, 2.5], [146.5, 2.5], [146.5, 7.5], [138, 7.5]];
const LIBH = 4.4, ANNH = 4.6;

// ---------------------------------------------------------------- textures
function brickTex() { // modular red-brown brick, running bond, light grey mortar
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(117); g.fillStyle = '#a19b90'; g.fillRect(0, 0, w, h);
    const bw = w / 8, bh = h / 24;
    for (let r = 0; r < 24; r++) for (let k = -1; k < 9; k++) {
      const x = k * bw + (r % 2 ? bw / 2 : 0), f = R(), q = R() * 18 - 9;
      const c = f < 0.16 ? [98, 48, 40] : f > 0.9 ? [152, 86, 64] : f > 0.8 ? [118, 58, 46] : [134, 68, 53];
      g.fillStyle = `rgb(${c[0] + q | 0},${c[1] + q * 0.6 | 0},${c[2] + q * 0.4 | 0})`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x + 3, r * bh + bh - 7, bw - 6, 4);
      for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,20,15' : '200,140,110'},.18)`; g.fillRect(x + 3 + R() * (bw - 10), r * bh + 4 + R() * (bh - 10), 4, 3); }
    }
  });
}
function pcTex(joint, seed) { // buff precast concrete, tile = one module (1.52 m) x 2 m; optional vertical panel joint
  return canvasTex(256, 336, (g, w, h) => {
    const R = rng(seed); g.fillStyle = '#d7cfbf'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { const v = 196 + R() * 40 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 18},.22)`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(120,110,95,.05)'; g.fillRect(R() * w, 0, 6 + R() * 20, h); } // faint weathering streaks
    if (joint) { g.fillStyle = '#9a9283'; g.fillRect(0, 0, 4, h); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(4, 0, 2, h); }
  });
}
function louvreTex() { return canvasTex(128, 128, (g) => { g.fillStyle = '#8d908f'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 8) { g.fillStyle = '#5d605f'; g.fillRect(0, y, 128, 3); g.fillStyle = '#b1b3b1'; g.fillRect(0, y + 3, 128, 1); } }); }
function mulchTex() { return canvasTex(256, 256, (g) => { const R = rng(5); g.fillStyle = '#4a3326'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { const v = R(); g.fillStyle = `rgb(${60 + v * 50 | 0},${40 + v * 30 | 0},${28 + v * 20 | 0})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 6, 1 + R() * 2); } }); }
function farFTex() { // far LOD fin facade: 2 modules (3.04 m) x (-1 .. TOP)
  return canvasTex(256, 512, (g) => {
    const y = (m) => 512 - ((m + 1) / (TOP + 1)) * 512, H = 256;
    g.fillStyle = '#d3cbbb'; g.fillRect(0, 0, H, 512);
    for (let k = 0; k < 2; k++) {
      const x0 = k * 128 + 10, x1 = (k + 1) * 128 - 10;
      g.fillStyle = '#a99f8f'; g.fillRect(x0, y(FAS), x1 - x0, y(BAND) - y(FAS)); // shaded back panel between fins
      for (const [a, b] of WR) { g.fillStyle = '#2d3136'; g.fillRect(x0 + 26, y(b), x1 - x0 - 52, y(a) - y(b)); g.fillStyle = '#e2dccf'; g.fillRect(x0, y(b + LED), x1 - x0, y(b) - y(b + LED)); }
    }
    g.fillStyle = '#e0d9cb'; g.fillRect(0, y(TOP), H, y(FAS) - y(TOP)); g.fillRect(0, y(BAND), H, y(GB) - y(BAND));
    g.fillStyle = '#7e4535'; g.fillRect(0, y(GB), H, 512 - y(GB));
    g.fillStyle = '#2b3036'; g.fillRect(40, y(GB - 0.12), 150, y(FFL + 0.55) - y(GB - 0.12));
  });
}
function signTex() { // Purdue-style building name sign: dark panel, white caps (assumed)
  return canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#222326'; g.fillRect(0, 0, w, h); g.fillStyle = '#b1946c'; g.fillRect(0, h - 14, w, 6);
    g.fillStyle = '#f2f0ea'; g.textAlign = 'center'; g.font = 'bold 60px Helvetica, Arial, sans-serif'; g.fillText('POTTER ENGINEERING CENTER', w / 2, 110);
    g.font = '44px Helvetica, Arial, sans-serif'; g.fillText('Siegesmund Engineering Library', w / 2, 190);
  }, { repeat: false });
}
function farBTex() { return canvasTex(128, 128, (g) => { const R = rng(8); g.fillStyle = '#8c4a37'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '60,25,18' : '190,120,90'},.15)`; g.fillRect(R() * 128, R() * 128, 6, 2); } }); }

// offset a closed ring inward by d (mitred)
function inset(ring, d) {
  const n = ring.length, F = ring.map((a, i) => makeFace(a, ring[(i + 1) % n], ring));
  return ring.map((_, i) => {
    const f0 = F[(i - 1 + n) % n], f1 = F[i];
    const p0 = [f0.A[0] - f0.n[0] * d, f0.A[1] - f0.n[1] * d], p1 = [f1.A[0] - f1.n[0] * d, f1.A[1] - f1.n[1] * d];
    const den = f0.u[0] * f1.u[1] - f0.u[1] * f1.u[0]; if (Math.abs(den) < 1e-6) return p1;
    const t = ((p1[0] - p0[0]) * f1.u[1] - (p1[1] - p0[1]) * f1.u[0]) / den;
    return [p0[0] + f0.u[0] * t, p0[1] + f0.u[1] * t];
  });
}
const segDist = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
const onRing = (p, ring) => ring.some((a, i) => segDist(p, a, ring[(i + 1) % ring.length]) < 0.05);

export async function build(G, zone) {
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const M = {
    brick: std({ map: brickTex(), roughness: 0.9 }),
    pcJ: std({ map: pcTex(true, 11), roughness: 0.85 }),
    pc: std({ map: pcTex(false, 12), roughness: 0.85 }),
    pcD: std({ map: pcTex(false, 13), color: 0xd6cec2, roughness: 0.88 }),
    cope: std({ color: 0xbab5aa, roughness: 0.8 }),
    roof: std({ color: 0xc9c9c4, roughness: 0.95 }),
    gwin: parallaxGlassMaterial({ color: 0x7a8994, room: [4.56, 3.4, 6], lit: 0.45, seed: 31, name: 'potr_gwin' }),
    cwin: parallaxGlassMaterial({ color: 0x6a7782, room: [1.52, 3.1, 4.5], lit: 0.3, seed: 32, strength: 0.7, name: 'potr_cwin' }),
    lwin: parallaxGlassMaterial({ color: 0x52606a, room: [1.5, 4.4, 5], lit: 0.4, seed: 33, strength: 0.7, fresnel: 1.5, floor: [0.1, 0.1, 0.1], wall: [0.5, 0.48, 0.45], name: 'potr_lib' }),
    frame: std({ color: 0x2c2a27, roughness: 0.45, metalness: 0.5 }),
    metal: std({ color: 0xa3a6a7, roughness: 0.45, metalness: 0.55 }),
    dmetal: std({ color: 0x3a3b3d, roughness: 0.5, metalness: 0.4 }),
    louvre: std({ map: louvreTex(), roughness: 0.6, metalness: 0.4 }),
    skyl: std({ color: 0x56626c, roughness: 0.12, metalness: 0.65, envMapIntensity: 1.6 }),
    door: std({ color: 0x27303a, roughness: 0.06, metalness: 0.6, envMapIntensity: 1.5 }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd09a86, roughness: 0.9, ...POFF }),
    asph: std({ color: 0x5d5e60, roughness: 0.95, ...POFF }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    shrub: std({ color: 0x3f5f2a, roughness: 0.9 }),
    shrub2: std({ color: 0x5a7034, roughness: 0.9 }),
    black: std({ color: 0x1d1e20, roughness: 0.5, metalness: 0.5 }),
    white: std({ color: 0xeeeeea, roughness: 0.6 }),
    lime: std({ color: 0xd8d0bc, roughness: 0.85 }),
    sign: std({ map: signTex(), roughness: 0.5 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const FM = { farF: std({ map: farFTex(), roughness: 0.85 }), farB: std({ map: farBTex(), roughness: 0.9 }), farR: std({ color: 0xc4c4bf, roughness: 0.95 }), farG: std({ color: 0x55626c, roughness: 0.2, metalness: 0.5 }) };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  const R = rng(1977);

  // ---------------------------------------------------------------- facade helpers
  const uq = (buf, f, s0, y0, s1, y1, o, ku, kv, us = 0, vs = 0) => buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1,
    [[(s0 - us) * ku, (y0 - vs) * kv], [(s1 - us) * ku, (y0 - vs) * kv], [(s1 - us) * ku, (y1 - vs) * kv], [(s0 - us) * ku, (y1 - vs) * kv]]);
  const bq = (f, s0, y0, s1, y1, o = 0) => uq(B.brick, f, s0, y0, s1, y1, o, KB[0], KB[1], -(f.u0 || 0));
  const brRevS = (f, s, y0, y1, o0, o1) => B.brick.q(f.P(s, y0, o0), f.P(s, y0, o1), f.P(s, y1, o1), f.P(s, y1, o0), 1, 1, [[o0 * KB[0], y0 * KB[1]], [o1 * KB[0], y0 * KB[1]], [o1 * KB[0], y1 * KB[1]], [o0 * KB[0], y1 * KB[1]]]);
  const brRevY = (f, s0, s1, y, o0, o1) => B.brick.q(f.P(s0, y, o0), f.P(s1, y, o0), f.P(s1, y, o1), f.P(s0, y, o1), 1, 1, [[s0 * KB[0], o0 * KB[1]], [s1 * KB[0], o0 * KB[1]], [s1 * KB[0], o1 * KB[1]], [s0 * KB[0], o1 * KB[1]]]);
  // wall with rectangular holes [s0,y0,s1,y1] (grid cells, continuous uv)
  const holey = (buf, f, s0, s1, y0, y1, holes, o, ku, kv, us = 0) => {
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
    const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3])) continue;
      if (buf === B.brick) bq(f, xs[i], ys[j], xs[i + 1], ys[j + 1], o); else uq(buf, f, xs[i], ys[j], xs[i + 1], ys[j + 1], o, ku, kv, us);
    }
  };
  // punched window in a wall plane o: brick reveals, stone sill, glass, mullions every ~1.5 m and a transom
  const win = (f, a, b, y0, y1, o, glass = B.gwin, dep = 0.14, mull = 1.5, trans = 0.72) => {
    brRevS(f, a, y0, y1, o, o - dep); brRevS(f, b, y0, y1, o, o - dep); brRevY(f, a, b, y1, o, o - dep);
    fBox(B.cope, f, a - 0.04, b + 0.04, o - dep, o + 0.05, y0 - 0.1, y0, 1);
    fq(glass, f, a, y0, b, y1, o - dep);
    const n = Math.max(1, Math.round((b - a) / mull)), fo = o - dep + 0.025;
    for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n; fq(B.frame, f, Math.max(a, s - 0.035), y0, Math.min(b, s + 0.035), y1, fo); }
    for (const [p, q] of [[y0, y0 + 0.06], [y1 - 0.06, y1]]) fq(B.frame, f, a, p, b, q, fo);
    if (trans && y1 - y0 > 1.6) fq(B.frame, f, a, y1 - trans - 0.03, b, y1 - trans + 0.03, fo);
  };
  // glass doors (pair) in an opening a..b, y0..y1 at plane o
  const doors = (f, a, b, y0, y1, o, dep = 0.25) => {
    fRevS(B.dmetal, f, a, y0, y1, o, o - dep); fRevS(B.dmetal, f, b, y0, y1, o, o - dep); fRevY(B.dmetal, f, a, b, y1, o, o - dep);
    fq(B.door, f, a, y0, b, y1, o - dep);
    const fo = o - dep + 0.03, n = Math.max(2, Math.round((b - a) / 1.0));
    for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n; fq(B.dmetal, f, Math.max(a, s - 0.05), y0, Math.min(b, s + 0.05), y1, fo); }
    fq(B.dmetal, f, a, y0 + 2.2, b, y0 + 2.3, fo); fq(B.dmetal, f, a, y0, b, y0 + 0.12, fo);
    for (let i = 0; i < n; i++) { const s = a + ((b - a) * (i + 0.5)) / n; fBox(B.metal, f, s - 0.3, s + 0.3, fo, fo + 0.06, y0 + 1.0, y0 + 1.05, 1); }
  };

  // ---------------------------------------------------------------- facades
  const n = MAIN.length, faces = MAIN.map((a, i) => makeFace(a, MAIN[(i + 1) % n], MAIN));
  let per = 0; faces.forEach((f) => { f.u0 = per; per += f.L; });
  const farQ = (f, s0, s1, t) => { const H = t === 'R' || t === 'T' ? TOWER : TOP; if (t === 'F') fq(F.farF, f, s0, -1, s1, TOP, 0, 1 / (2 * MOD), 1 / (TOP + 1), -1); else fq(F.farB, f, s0, -1, s1, H, 0, 1 / 4, 1 / 4); };

  const zoneF = (f, s0, s1, g) => {
    const W = s1 - s0, nm = Math.max(1, Math.round((W - FW) / MOD)), m = (W - FW) / nm, fc = (k) => s0 + FW / 2 + k * m;
    // ground floor: recessed brick with tall dark windows between projecting piers (every 3 modules)
    if (g === 'g') {
      const nb = Math.max(1, Math.round(W / (3 * m))), bw = W / nb, holes = [];
      for (let i = 0; i < nb; i++) { const c = s0 + bw * (i + 0.5), hw = Math.min(1.5, (bw - 1.5) / 2); if (hw > 0.4) holes.push([c - hw, FFL + 0.55, c + hw, GB - 0.12]); }
      holey(B.brick, f, s0, s1, -1, GB, holes, GW);
      for (const h of holes) win(f, h[0], h[2], h[1], h[3], GW);
      for (let i = 0; i <= nb; i++) {
        const c = s0 + bw * i, a = Math.max(s0, c - 0.45), b = Math.min(s1, c + 0.45);
        bq(f, a, -1, b, GB, -0.06); if (a > s0 + 0.01) brRevS(f, a, -1, GB, GW, -0.06); if (b < s1 - 0.01) brRevS(f, b, -1, GB, GW, -0.06);
      }
    } else bq(f, s0, -1, s1, GB, GW);
    brRevS(f, s0, -1, GB, GW, 0); brRevS(f, s1, -1, GB, GW, 0);
    fRevY(B.pc, f, s0, s1, GB, 0, GW);
    // precast band and fascia (joints on the fin lines)
    uq(B.pcJ, f, s0, GB, s1, BAND, 0, 1 / m, 0.5, fc(0));
    uq(B.pcJ, f, s0, FAS, s1, TOP, 0, 1 / m, 0.5, fc(0));
    fRevY(B.pc, f, s0, s1, BAND, 0, -D); fRevY(B.pc, f, s0, s1, FAS, 0, -D);
    // back panels with the clerestory windows
    const holes = [];
    for (let k = 0; k < nm; k++) { const c = (fc(k) + fc(k + 1)) / 2; for (const [a, b] of WR) holes.push([c - 0.36, a, c + 0.36, b]); }
    holey(B.pcD, f, s0, s1, BAND, FAS, holes, -D, 0.5, 0.5);
    for (const [a, y0, b, y1] of holes) {
      const o0 = -D, o1 = -D - 0.1;
      fq(B.cwin, f, a, y0, b, y1, o1); fRevS(B.pcD, f, a, y0, y1, o0, o1); fRevS(B.pcD, f, b, y0, y1, o0, o1); fRevY(B.pcD, f, a, b, y0, o0, o1);
      fq(B.frame, f, a, y0, b, y0 + 0.05, o1 + 0.02); fq(B.frame, f, (a + b) / 2 - 0.02, y0, (a + b) / 2 + 0.02, y1, o1 + 0.02);
    }
    // fins
    for (let k = 0; k <= nm; k++) { const s = fc(k); fq(B.pc, f, s - FW / 2, BAND, s + FW / 2, FAS, 0, 0.5, 0.5); fRevS(B.pc, f, s - FW / 2, BAND, FAS, 0, -D); fRevS(B.pc, f, s + FW / 2, BAND, FAS, 0, -D); }
    // ledges between the fins (sloped tops)
    for (const [, yb] of WR) for (let k = 0; k < nm; k++) {
      const a = fc(k) + FW / 2, b = fc(k + 1) - FW / 2, y1 = yb + LED;
      fq(B.pc, f, a, yb, b, y1, 0, 0.5, 0.5); fRevY(B.pc, f, a, b, yb, 0, -D);
      B.pc.q(f.P(a, y1, 0), f.P(b, y1, 0), f.P(b, y1 + 0.14, -D), f.P(a, y1 + 0.14, -D), 1, 1);
    }
  };

  const zoneB = (f, s0, s1, t, g) => {
    const W = s1 - s0, H = t === 'R' || t === 'T' ? TOWER : TOP, holes = [], wins = [], drs = [];
    if (g === 'g') { const nb = Math.max(1, Math.round(W / 4.56)), bw = W / nb; for (let i = 0; i < nb; i++) { const c = s0 + bw * (i + 0.5), hw = Math.min(1.5, (bw - 1.5) / 2); if (hw > 0.4) wins.push([c - hw, FFL + 0.55, c + hw, GB - 0.12]); } }
    if (g === 'w') { const c = (s0 + s1) / 2; wins.push([c - 0.22, 5.4, c + 0.22, 6.2, 1], [c - 0.22, 9.3, c + 0.22, 10.1, 1]); }
    if (g === 'e') { drs.push([s0 + 0.35, UP, s0 + 3.9, UP + 2.9]); wins.push([s0 + 4.45, UP + 0.9, s0 + 5.3, UP + 2.6]); }
    if (g === 'd') drs.push([s0 + 0.4, 0, s1 - 0.4, 2.6]);
    holes.push(...wins, ...drs);
    holey(B.brick, f, s0, s1, -1, H, holes, 0);
    for (const h of wins) win(f, h[0], h[2], h[1], h[3], 0, h[4] ? B.cwin : B.gwin, 0.12, h[4] ? 9 : 1.5);
    for (const h of drs) doors(f, h[0], h[2], h[1], h[3], 0);
    if (t === 'B') fBox(B.cope, f, s0, s1, -0.02, 0.04, H - 0.2, H, 1); // stone coping strip
  };

  // precast window stack (SW notch, vestibule): precast surround, horizontal windows on each upper floor
  const zoneS = (f, s0, s1, t) => {
    const holes = [], y0 = t === 'E' ? 3.4 : -1;
    for (const [a, b] of [[5.3, 6.4], [7.5, 8.6], [9.7, 10.8], [11.9, 12.9]]) holes.push([s0 + 0.3, a, s1 - 0.3, b]);
    if (t === 'S') holes.push([s0 + 0.3, 0.2, s1 - 0.3, 2.6]);
    holey(B.pcJ, f, s0, s1, y0, TOP, holes, 0, 1 / 1.6, 0.5, s0);
    for (const [a, ya, b, yb] of holes) {
      fRevS(B.pc, f, a, ya, yb, 0, -0.45); fRevS(B.pc, f, b, ya, yb, 0, -0.45); fRevY(B.pc, f, a, b, ya, 0, -0.45); fRevY(B.pc, f, a, b, yb, 0, -0.45);
      fq(B.cwin, f, a, ya, b, yb, -0.45);
      const nm = Math.max(1, Math.round((b - a) / 1.2)); for (let i = 1; i < nm; i++) { const s = a + ((b - a) * i) / nm; fq(B.frame, f, s - 0.03, ya, s + 0.03, yb, -0.42); }
    }
    if (t === 'E') { // storefront vestibule with doors below
      doors(f, s0 + 0.2, s1 - 0.2, 0, 3.2, 0, 0.6);
      fq(B.pcJ, f, s0, 3.2, s1, 3.4, 0, 1 / 1.6, 0.5); fRevY(B.pc, f, s0, s1, 3.2, 0, -0.6);
      fq(B.dmetal, f, s0, 0, s0 + 0.2, 3.2, 0); fq(B.dmetal, f, s1 - 0.2, 0, s1, 3.2, 0);
    }
  };

  faces.forEach((f, ei) => {
    const d = DEF[ei][1], L = f.L;
    const zones = (Array.isArray(d) ? d : [[0, 0, d[0], d.slice(1)]]).map(([a, b, t, g]) => ({ s0: a < 0 ? L + a : a, s1: b <= 0 ? L + b : b, t, g }));
    for (const { s0, s1, t, g } of zones) {
      if (t === 'F') zoneF(f, s0, s1, g); else if (t === 'S' || t === 'E') zoneS(f, s0, s1, t); else zoneB(f, s0, s1, t, g);
      farQ(f, s0, s1, t);
    }
  });

  // ---------------------------------------------------------------- roofs
  const parapet = (ring, yR, yT, inner, capBuf = B.cope) => {
    const ins = inset(ring, 0.3);
    fillPoly(B.roof, ins, yR, 0.3);
    ins.forEach((p, i) => {
      const q = ins[(i + 1) % ins.length], a = ring[i], b = ring[(i + 1) % ring.length];
      inner.q([p[0], yR, p[1]], [q[0], yR, q[1]], [q[0], yT, q[1]], [p[0], yT, p[1]], 1, 1);
      capBuf.q([a[0], yT, a[1]], [b[0], yT, b[1]], [q[0], yT, q[1]], [p[0], yT, p[1]], 1, 1);
    });
  };
  parapet(MAIN, ROOF, TOP, B.cope);
  fillPoly(F.farR, MAIN, TOP, 0.3);
  // brick tower masses: walls on the edges inside the main roof, parapet + inner roof
  for (const ring of [SE_MASS, N_MASS]) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (onRing(mid, MAIN)) return;
      const f = makeFace(a, b, ring); f.u0 = 0;
      bq(f, 0, ROOF - 0.1, f.L, TOWER, 0); fBox(B.cope, f, 0, f.L, -0.02, 0.04, TOWER - 0.2, TOWER, 1);
      fq(F.farB, f, 0, TOP - 0.2, f.L, TOWER, 0, 1 / 4, 1 / 4);
    });
    parapet(ring, TOWER - 0.7, TOWER, B.brick);
    fillPoly(F.farR, ring, TOWER, 0.3);
  }
  // penthouses: brick boxes with a dark metal fascia, louvre panels, membrane roof
  const box = (ring, y0, y1, wall, far = true, skip = []) => {
    ring.forEach((a, i) => {
      if (skip.includes(i)) return;
      const b = ring[(i + 1) % ring.length], f = makeFace(a, b, ring); f.u0 = i * 7.3;
      wall(f, i);
      if (far) fq(F.farB, f, 0, y0, f.L, y1, 0, 1 / 4, 1 / 4);
    });
    if (far) fillPoly(F.farR, ring, y1, 0.3);
  };
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const pent = (x0, z0, x1, z1, h, skip = []) => {
    const ring = rect(x0, z0, x1, z1);
    box(ring, ROOF, h, (f, i) => {
      bq(f, 0, ROOF - 0.1, f.L, h - 0.55, 0);
      fq(B.dmetal, f, -0.05, h - 0.55, f.L + 0.05, h, 0.05); fRevY(B.dmetal, f, -0.05, f.L + 0.05, h - 0.55, 0, 0.05);
      const nl = Math.floor(f.L / 6);
      for (let k = 0; k < nl; k++) { const s = (f.L - nl * 6) / 2 + k * 6 + 1.5; if ((k + i) % 2 === 0) { fq(B.louvre, f, s, ROOF + 0.9, s + 3, ROOF + 3.4, 0.03, 1 / 1.2, 1 / 1.2); fBox(B.dmetal, f, s - 0.05, s + 3.05, 0, 0.06, ROOF + 0.85, ROOF + 0.9, 1); } }
    }, true, skip);
    fillPoly(B.roof, ring, h, 0.3);
  };
  pent(137.5, -45, 148.5, -14.5, 18.7);
  pent(119, -44.5, 137.5, -35, 17.6, [1]);
  // rooftop exhaust fans, AC units, ducts (ortho)
  const fan = (x, z, y = ROOF) => { vCyl(B.metal, x, z, 0.6, y, y + 0.35, 10); vCyl(B.metal, x, z, 0.52, y + 0.35, y + 1.15, 10, undefined, 0.3); vCyl(B.dmetal, x, z, 0.17, y + 1.15, y + 2.7, 8); vCyl(B.dmetal, x, z, 0.24, y + 2.7, y + 2.85, 8); };
  for (const x of [151.5, 154, 156.5, 159]) for (const z of [-46, -42]) fan(x, z);
  for (const [x, z] of [[151, -30.5], [154, -30.5], [152.5, -27.5], [129, -2], [131.5, -2], [122.5, -32], [122.5, -29.5], [149, -24], [162, -30]]) fan(x, z);
  for (const [x, z, w, d2, h] of [[154.5, -36, 3.2, 2.0, 1.4], [127, -24, 2.6, 1.8, 1.3], [158, -20, 2.4, 1.6, 1.2], [132, -50, 3, 2, 1.5]]) {
    aBox(B.metal, x - w / 2, ROOF, z - d2 / 2, x + w / 2, ROOF + h, z + d2 / 2, 0.5); aBox(B.dmetal, x - w / 2 + 0.2, ROOF + h, z - 0.5, x - w / 2 + 1.2, ROOF + h + 0.15, z + 0.5, 1);
    aBox(F.farR, x - w / 2, TOP, z - d2 / 2, x + w / 2, ROOF + h, z + d2 / 2, 0.5);
  }
  for (const z of [-46, -42]) { aBox(B.metal, 148.5, ROOF + 1.6, z - 0.35, 159.5, ROOF + 2.2, z + 0.35, 0.5); for (const x of [150, 153, 156, 159]) aBox(B.dmetal, x - 0.05, ROOF, z - 0.05, x + 0.05, ROOF + 1.6, z + 0.05, 1); }

  // ---------------------------------------------------------------- library pavilion (glazed, west) + service annex (north-west)
  box(LIB, -1, LIBH, (f, i) => {
    if (i === 2 || i === 3) return; // against the annex / main building
    if (i === 1) { bq(f, 0, -1, f.L, LIBH - 0.6, 0); fq(B.dmetal, f, 0, LIBH - 0.6, f.L, LIBH, 0.06); return; }
    bq(f, 0, -1, f.L, 0.8, 0); fBox(B.cope, f, 0, f.L, -0.02, 0.06, 0.72, 0.82, 1);
    fq(B.lwin, f, 0, 0.8, f.L, LIBH - 0.65, -0.1);
    const nm = Math.max(1, Math.round(f.L / 1.5)); for (let k = 0; k <= nm; k++) { const s = (f.L * k) / nm; fBox(B.frame, f, Math.max(0, s - 0.05), Math.min(f.L, s + 0.05), -0.1, 0.02, 0.8, LIBH - 0.65, 1); }
    fq(B.frame, f, 0, 2.7, f.L, 2.78, -0.08);
    fq(B.dmetal, f, -0.08, LIBH - 0.65, f.L + 0.08, LIBH, 0.08); fRevY(B.dmetal, f, -0.08, f.L + 0.08, LIBH - 0.65, -0.1, 0.08);
  });
  fillPoly(B.roof, inset(LIB, 0.35).map(([x, z]) => [x, Math.min(z, -31.2)]).filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]), LIBH - 0.1, 0.5);
  { const x0 = 109.15, x1 = 116.35, z0 = -31.2, z1 = -23.15, yr = LIBH + 0.9; // ridge skylight (ortho: striped glass)
    B.skyl.q([x0, LIBH - 0.1, z1], [x1, LIBH - 0.1, z1], [x1, yr, (z0 + z1) / 2], [x0, yr, (z0 + z1) / 2], 1, 1); B.skyl.q([x1, LIBH - 0.1, z0], [x0, LIBH - 0.1, z0], [x0, yr, (z0 + z1) / 2], [x1, yr, (z0 + z1) / 2], 1, 1);
    for (const x of [x0, x1]) B.dmetal.tri([x, LIBH - 0.1, z0], [x, LIBH - 0.1, z1], [x, yr, (z0 + z1) / 2], [0, 0], [1, 0], [0.5, 1]);
    for (let x = x0; x <= x1 + 0.01; x += 0.9) { tube(B.frame, [x, LIBH - 0.08, z1], [x, yr + 0.02, (z0 + z1) / 2], 0.03, 4); tube(B.frame, [x, LIBH - 0.08, z0], [x, yr + 0.02, (z0 + z1) / 2], 0.03, 4); }
    aBox(B.metal, 110.5, LIBH - 0.1, -46.5, 112.3, LIBH + 1.1, -44.8, 0.5); aBox(B.metal, 113, LIBH - 0.1, -40, 114.4, LIBH + 0.7, -38.8, 0.5); }
  { const ins = inset(LIB, 0.35); ins.forEach((p, i) => { const q = ins[(i + 1) % ins.length], a = LIB[i], b = LIB[(i + 1) % LIB.length]; B.dmetal.q([a[0], LIBH, a[1]], [b[0], LIBH, b[1]], [q[0], LIBH, q[1]], [p[0], LIBH, p[1]], 1, 1); B.dmetal.q([p[0], LIBH - 0.1, p[1]], [q[0], LIBH - 0.1, q[1]], [q[0], LIBH, q[1]], [p[0], LIBH, p[1]], 1, 1); }); }
      box(ANNEX, -1, ANNH, (f, i) => {
    if (i === 2) return;
    const holes = i === 0 ? [[3.2, 0, 5.2, 2.5], [7.0, 1.6, 9.0, 3.4]] : [];
    holey(B.brick, f, 0, f.L, -1, ANNH, holes, 0);
    if (i === 0) { fq(B.dmetal, f, 3.2, 0, 5.2, 2.5, -0.1); fRevS(B.dmetal, f, 3.2, 0, 2.5, 0, -0.1); fRevS(B.dmetal, f, 5.2, 0, 2.5, 0, -0.1); fRevY(B.dmetal, f, 3.2, 5.2, 2.5, 0, -0.1); fq(B.louvre, f, 7.0, 1.6, 9.0, 3.4, -0.05, 0.8, 0.8); fRevS(B.cope, f, 7, 1.6, 3.4, 0, -0.05); fRevS(B.cope, f, 9, 1.6, 3.4, 0, -0.05); }
    fBox(B.cope, f, 0, f.L, -0.02, 0.04, ANNH - 0.2, ANNH, 1);
  });
  parapet(ANNEX, ANNH - 0.5, ANNH, B.brick);

  // ---------------------------------------------------------------- SE entrance: canopy, plaza ring, curved steps, ramp
  aBox(B.pcJ, 160.9, 3.45, -4.5, 165.9, 4.55, -1.1, 1 / 1.9); // precast canopy box
  aBox(B.pc, 161.0, 3.4, -4.4, 165.8, 3.45, -1.2, 0.5);
  aBox(B.brick, 164.6, UP, -2.1, 165.5, 3.45, -1.25, KB[0]); // brick pier under the canopy's front edge
  for (const [x, z] of [[162.5, -2.8], [163.8, -2.8]]) vCyl(B.white, x, z, 0.15, 3.33, 3.4, 8); // downlights
  const PU = [[152.7, -4.3], ...arc(O[0], O[1], 6, Math.PI, Math.PI / 4, 18), [166.3, O[1] + 6 * Math.SQRT1_2], [166.3, -4.5], [161.1, -4.5], [156.3, -4.3]];
  fillPoly(B.conc, PU, UP, 0.4);
  const boxes = [];
  // curved steps on the south (3 risers), retaining face elsewhere
  const SA0 = Math.PI * 0.25, SA1 = Math.PI * 0.85, NS = 3, TR = 0.35, RS = UP / NS;
  for (let k = 0; k < NS; k++) {
    const r0 = 6 + k * TR, r1 = r0 + TR, yT = UP - (k + 1) * RS, yF = UP - k * RS;
    const a = arc(O[0], O[1], r0, SA0, SA1, 16), b = arc(O[0], O[1], r1, SA0, SA1, 16);
    for (let i = 0; i < 16; i++) {
      B.conc.q([a[i][0], yT, a[i][1]], [a[i + 1][0], yT, a[i + 1][1]], [b[i + 1][0], yT, b[i + 1][1]], [b[i][0], yT, b[i][1]], 0.4, 0.4);
      B.conc.q([a[i][0], yT, a[i][1]], [a[i + 1][0], yT, a[i + 1][1]], [a[i + 1][0], yF, a[i + 1][1]], [a[i][0], yF, a[i][1]], 0.4, 0.4);
    }
    if (yT > 0.01) { const pts = arc(O[0], O[1], r1, SA0, SA1, 8); for (let i = 0; i < 8; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; boxes.push({ min: [Math.min(x0, x1) - 0.3, 0, Math.min(z0, z1) - 0.3], max: [Math.max(x0, x1) + 0.3, yT, Math.max(z0, z1) + 0.3], noNav: true }); } }
  }
  { const ar = arc(O[0], O[1], 6, SA1, Math.PI, 6); for (let i = 0; i < 6; i++) B.lime.q([ar[i][0], -0.1, ar[i][1]], [ar[i + 1][0], -0.1, ar[i + 1][1]], [ar[i + 1][0], UP, ar[i + 1][1]], [ar[i][0], UP, ar[i][1]], 1, 1); }
  // handrail down the middle of the steps
  { const a = Math.PI * 0.55, p0 = [O[0] + Math.cos(a) * 5.8, O[1] + Math.sin(a) * 5.8], p1 = [O[0] + Math.cos(a) * (6 + NS * TR + 0.3), O[1] + Math.sin(a) * (6 + NS * TR + 0.3)];
    tube(B.black, [p0[0], UP + 0.9, p0[1]], [p1[0], 0.9, p1[1]], 0.025, 6); for (const p of [p0, p1]) tube(B.black, [p[0], 0, p[1]], [p[0], UP + 0.9, p[1]], 0.025, 6); }
  // ramp along the east edge, down to the south
  { const x0 = 166.3, x1 = 169.6, z0 = O[1] + 6 * Math.SQRT1_2, z1 = z0 + 6.5;
    B.conc.q([x0, UP, z0], [x1, UP, z0], [x1, 0.01, z1], [x0, 0.01, z1], 0.4, 0.4);
    fillPoly(B.conc, [[x0, -4.5], [x1, -4.5], [x1, z0], [x0, z0]], UP, 0.4);
    B.lime.q([x1, -0.1, -4.5], [x1, -0.1, z1], [x1, 0.01, z1], [x1, UP, z0], 1, 1); B.lime.q([x1, -0.1, -4.5], [x1, UP, -4.5], [x1, UP, z0], [x1, -0.1, z0], 1, 1);
    tube(B.black, [x1 - 0.1, UP + 0.9, z0], [x1 - 0.1, 0.9, z1], 0.025, 6); tube(B.black, [x1 - 0.1, UP + 0.9, -4.3], [x1 - 0.1, UP + 0.9, z0], 0.025, 6);
    for (const z of [-4.3, z0, (z0 + z1) / 2, z1]) { const y = z <= z0 ? UP : UP * (1 - (z - z0) / (z1 - z0)); tube(B.black, [x1 - 0.1, y, z], [x1 - 0.1, y + 0.9, z], 0.025, 6); }
    boxes.push({ min: [x0, 0, -4.5], max: [x1, UP, z0], noNav: true }); }
  boxes.push({ min: [161.1, 0, -4.5], max: [166.3, UP, 0.7], noNav: true });
  // raised mulch ring round the tower with a concrete curb
  const RING_O = arc(O[0], O[1], 4.6, Math.PI, 0, 20), RING_I = arc(O[0], O[1], 2.4, 0, Math.PI, 12);
  fillPoly(B.mulch, [[154.1, -4.3], ...RING_O, [163.3, -0.6], [161.1, -0.6], ...RING_I, [156.3, -4.3]], UP + 0.25, 0.3);
  for (let i = 0; i < 20; i++) { const [x0, z0] = RING_O[i], [x1, z1] = RING_O[i + 1], f = makeFace([x0, z0], [x1, z1]); fBox(B.lime, f, 0, f.L, -0.1, 0.12, UP - 0.05, UP + 0.32, 1); }
  { const f = makeFace([163.3, 0.7], [163.3, -0.6]); fBox(B.lime, f, 0, 1.3, -0.1, 0.1, UP - 0.05, UP + 0.32, 1); }
  { const f = makeFace([154.1, 0.7], [154.1, -4.3]); fBox(B.lime, f, 0, 5, -0.1, 0.1, UP - 0.05, UP + 0.32, 1); }
  for (let i = 0; i < 26; i++) { const a = Math.PI - (i / 25) * Math.PI + (R() - 0.5) * 0.08, r = 3.0 + R() * 1.2, x = O[0] + Math.cos(a) * r, z = O[1] + Math.sin(a) * r, s = 0.35 + R() * 0.3; blob(R() < 0.6 ? B.shrub : B.shrub2, [x, UP + 0.25 + s * 0.5, z], s, s * 0.8, s, R); }
  for (let z = -3.8; z < 0.5; z += 0.9) { const s = 0.4 + R() * 0.2; blob(B.shrub, [155.2, UP + 0.25 + s * 0.5, z], s, s * 0.8, s, R); }

  // ---------------------------------------------------------------- site
  const Y = 0.03;
  // Centennial Mall pavers south of the building, concrete walks, north service yard (asphalt)
  fillPoly(B.pav, [[110, 5.5], [180, 5.5], [180, 14], [110, 14]], Y, 0.5);
  fillPoly(B.conc, [[116.7, 2], [133.7, 2], [133.7, 5.6], [116.7, 5.6]], Y + 0.003, 0.4);
  fillPoly(B.conc, [[166.9, -4.5], [178.8, -4.5], [178.8, 5.6], [166.9, 5.6]], Y + 0.002, 0.4);
  fillPoly(B.asph, [[112, -66], [167, -66], [167, -59.6], [165.2, -57.3], [128.9, -54.8], [126.3, -54.8], [126.3, -49.3], [112, -50]], Y, 0.3);
  ribbon(B.conc, [[171, -66], [171, -57.5], [167.6, -55.8]], 2.2, Y + 0.004, 0.4);
  // raised brick-walled bed along the south recess (mulch, shrubs, 3 trees)
  { const x0 = 133.7, x1 = 152.6, z0 = -4.3, z1 = 1.5, h = 0.6;
    const ring = rect(x0, z0, x1, z1); fillPoly(B.mulch, ring, h - 0.1, 0.3);
    for (const [a, b] of [[[x0, z1], [x1, z1]], [[x1, z1], [x1, z0]]]) { const f = makeFace(a, b); f.u0 = 0; bq(f, 0, -0.1, f.L, h, 0); bq(f, 0, -0.1, f.L, h, -0.3); fBox(B.lime, f, -0.03, f.L + 0.03, -0.33, 0.03, h, h + 0.08, 1); }
    for (let x = x0 + 0.8; x < x1 - 0.5; x += 0.85) for (const z of [z1 - 0.9, z0 + 1.2]) { const s = 0.35 + R() * 0.25; blob(R() < 0.7 ? B.shrub : B.shrub2, [x + (R() - 0.5) * 0.3, h - 0.1 + s * 0.5, z + (R() - 0.5) * 0.6], s, s * 0.85, s, R); }
    fillPoly(B.mulch, [[152.6, -4.3], [154.1, -4.3], [154.1, 1.5], [152.6, 1.5]], 0.05, 0.3); }
  // SW: brick planter walls with limestone caps in front of the wing (Centennial Mall photo)
  for (const [a, b] of [[[117.5, 7.6], [126.6, 7.6]], [[131.1, 7.4], [133.7, 7.4]]]) { const f = makeFace(a, b); f.u0 = 3; fBox(B.lime, f, -0.05, f.L + 0.05, -0.32, 0.05, 0.75, 0.85, 1); bq(f, 0, -0.1, f.L, 0.75, 0.0); bq(f, 0, -0.1, f.L, 0.75, -0.27); }
  fillPoly(B.mulch, [[117.5, 5.2], [126.6, 5.2], [126.6, 7.35], [117.5, 7.35]], 0.65, 0.3);
  for (let x = 118; x < 126.4; x += 0.8) { const s = 0.4 + R() * 0.2; blob(B.shrub, [x, 0.65 + s * 0.5, 6.4], s, s * 0.9, s * 1.1, R); }
  // small dark-roofed pavilion south of the recess (purpose unknown), with a hedge
  { const [x0, z0, x1, z1] = [138.6, 3.1, 145.9, 6.9];
    box(rect(x0, z0, x1, z1), 0, 2.8, (f) => { bq(f, 0, -0.5, f.L, 2.75, 0); }, false);
    const e = 0.6, yE = 2.8, yR = 3.9, X0 = x0 - e, X1 = x1 + e, Z0 = z0 - e, Z1 = z1 + e, zm = (z0 + z1) / 2, xa = X0 + (Z1 - Z0) / 2, xb = X1 - (Z1 - Z0) / 2;
    B.dmetal.q([X0, yE, Z1], [X1, yE, Z1], [xb, yR, zm], [xa, yR, zm], 1, 1); B.dmetal.q([X1, yE, Z0], [X0, yE, Z0], [xa, yR, zm], [xb, yR, zm], 1, 1);
    B.dmetal.tri([X0, yE, Z0], [X0, yE, Z1], [xa, yR, zm], [0, 0], [1, 0], [0.5, 1]); B.dmetal.tri([X1, yE, Z1], [X1, yE, Z0], [xb, yR, zm], [0, 0], [1, 0], [0.5, 1]);
    fillPoly(B.dmetal, [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], yE - 0.01, 1);
    aBox(F.farB, x0, 0, z0, x1, yE, z1, 0.25); aBox(F.farR, 160.9, 3.45, -4.5, 165.9, 4.55, -1.1, 0.5); F.farR.q([X0, yE, Z1], [X1, yE, Z1], [xb, yR, zm], [xa, yR, zm], 1, 1); F.farR.q([X1, yE, Z0], [X0, yE, Z0], [xa, yR, zm], [xb, yR, zm], 1, 1);
    for (let x = X0 - 0.3; x <= X1 + 0.3; x += 0.7) for (const z of [Z0 - 0.5, Z1 + 0.5]) blob(B.shrub, [x, 0.45, z], 0.5, 0.5, 0.45, R);
    for (let z = Z0; z <= Z1; z += 0.7) for (const x of [X0 - 0.5, X1 + 0.5]) blob(B.shrub, [x, 0.45, z], 0.45, 0.5, 0.5, R); }
  // east foundation bed with shrubs; west bed along the library
  fillPoly(B.mulch, [[166.9, -54], [169.2, -54], [169.2, -4.5], [166.9, -4.5]], Y + 0.01, 0.3);
  for (let z = -53; z < -5.5; z += 1.1 + R() * 0.4) { const s = 0.4 + R() * 0.25; blob(R() < 0.7 ? B.shrub : B.shrub2, [168.2 + (R() - 0.5) * 0.6, s * 0.55, z], s, s * 0.8, s, R); }
  fillPoly(B.mulch, [[106.8, -49.8], [108.8, -49.8], [108.8, -22.8], [106.8, -22.8]], Y + 0.01, 0.3);
  for (let z = -49; z < -23.5; z += 1.2) { const s = 0.4 + R() * 0.2; blob(B.shrub, [107.7, s * 0.55, z], s, s * 0.8, s, R); }
  fillPoly(B.mulch, [[108, -22.8], [116.7, -22.8], [116.7, 2], [108, 2]], Y + 0.005, 0.3);
  // dumpster + service door canopy on the north
  aBox(B.dmetal, 112.6, 0, -59.2, 114.6, 1.4, -57.6, 0.5); aBox(B.metal, 115.2, 0, -59.2, 117.2, 1.3, -57.6, 0.5);
  aBox(B.dmetal, 165.2, 3.0, -57.6, 168.4, 3.25, -54.0, 1); for (const z of [-57.4, -54.2]) vCyl(B.dmetal, 168.2, z, 0.08, 0, 3.0, 8);
  // building name sign on a limestone base at the plaza's south-west edge (assumed position)
  { const x0 = 147.4, x1 = 151.2, z = 4.0; aBox(B.lime, x0 - 0.15, 0, z - 0.25, x1 + 0.15, 0.4, z + 0.25, 1); aBox(B.dmetal, x0, 0.4, z - 0.1, x1, 1.3, z + 0.1, 1); aBox(B.lime, x0 - 0.08, 1.3, z - 0.16, x1 + 0.08, 1.38, z + 0.16, 1);
    B.sign.q([x0 + 0.05, 0.45, z + 0.105], [x1 - 0.05, 0.45, z + 0.105], [x1 - 0.05, 1.25, z + 0.105], [x0 + 0.05, 1.25, z + 0.105], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    B.sign.q([x1 - 0.05, 0.45, z - 0.105], [x0 + 0.05, 0.45, z - 0.105], [x0 + 0.05, 1.25, z - 0.105], [x1 - 0.05, 1.25, z - 0.105], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    boxes.push({ min: [x0 - 0.15, 0, z - 0.25], max: [x1 + 0.15, 1.38, z + 0.25] }); }
  // small white regulatory signs by the plaza, bollards
  for (const [x, z] of [[156.2, 7.6], [164.0, 7.9]]) { vCyl(B.black, x, z, 0.04, 0, 2.1, 6); rBox(B.white, x, z + 0.05, 0.22, 0.015, 0, 1.6, 2.1, 1); }

  // ---------------------------------------------------------------- instanced furniture
  const inst = (proto, items) => {
    const out = [], Q = new Quaternion(), E = new Euler(), Mx = new Matrix4(), P = new Vector3(), S = new Vector3();
    if (!items.length) return out;
    for (const [key, geos] of Object.entries(proto)) {
      const geo = mergeGeometries(geos.map((g) => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(a)) c.deleteAttribute(a); if (!c.attributes.uv) c.setAttribute('uv', new Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; }));
      const m = new InstancedMesh(geo, MATS[key](), items.length); m.castShadow = m.receiveShadow = true;
      items.forEach((it, i) => { E.set(0, it.yaw || 0, 0); Q.setFromEuler(E); Mx.compose(P.set(it.x, it.y ?? 0, it.z), Q, S.setScalar(it.s || 1)); m.setMatrixAt(i, Mx); if (key === 'tint') m.setColorAt(i, it.color || new Color(0x884422)); });
      m.instanceMatrix.needsUpdate = true; out.push(m);
    }
    return out;
  };
  const lamps = [[120, 10.6], [135, 10.6], [150, 10.6], [178.5, 8.5], [177.5, -8], [177.5, -24], [177.5, -40], [177.5, -56], [105.5, -40], [105.5, -20], [105.5, 0], [140, -64], [158, -64]].map(([x, z]) => ({ x, z }));
  const benches = [[124, 9.3, Math.PI], [129, 9.3, Math.PI], [140, 9.4, Math.PI], [150, 9.4, Math.PI], [155, 9.6, Math.PI], [162, 9.8, Math.PI]].map(([x, z, yaw]) => ({ x, z, yaw }));
  const bolls = [[153.3, 5.2], [164.4, 5.1], [166.6, 5.3], [161.6, -1.2]].map(([x, z]) => ({ x, z, y: z < 0 ? UP : 0 }));
  const racks = [], bikes = [];
  for (const [xa, xb, z] of [[170.4, 175.8, 4.2], [121.5, 125.5, 9.6]]) for (let x = xa; x <= xb; x += 0.9) { racks.push({ x, z, yaw: Math.PI / 2 }); if (R() < 0.6) bikes.push({ x: x + 0.05, z, yaw: Math.PI / 2, color: new Color().setHSL(R(), 0.45, 0.3) }); }
  const props = new Group(); props.name = 'potr_props';
  props.add(...inst(PROTO.lamp, lamps), ...inst(PROTO.bench, benches), ...inst(PROTO.bollard, bolls), ...inst(PROTO.rack, racks), ...inst(PROTO.bike, bikes));

  // ---------------------------------------------------------------- trees
  const T = [
    [156.0, 5.0, 'pear', 0.42], [161.8, 5.4, 'maple', 0.4], // in the SE plaza ring
    [139, -1, 'locust', 0.62], [146, -0.5, 'locust', 0.6], [151.5, -1, 'locust', 0.58], // south bed
    [168.6, -12, 'linden', 0.6], [168.6, -30, 'linden', 0.58], [168.6, -46, 'pear', 0.5], // east foundation bed (tall slim, photos)
    [173, -20, 'oak', 0.75], [174, -38, 'maple', 0.8], [172.5, -58, 'spruce', 0.75], [175.5, -50, 'spruce', 0.8], [175, -3, 'pear', 0.5],
    [111, -15, 'oak', 1.0], [113, -5, 'maple', 0.95], [110, 2, 'oak', 0.9], [114, -19, 'linden', 0.85], [104.5, -30, 'maple', 0.8],
    [143, -68, 'oak', 0.9], [152, -67, 'maple', 0.85], [120, -68, 'linden', 0.8],
  ];
  const trees = buildWalkTrees({ trees: T.map(([x, z, sp, s]) => ({ x, z, sp, scale: s * (0.95 + R() * 0.1) })) });
  trees.name = 'potr_trees';

  // ---------------------------------------------------------------- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  near.add(props);
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => { trees.update?.(camera); });
  group.add(near, far, pump, trees);
  const tris = sumTris(B), trisFar = sumTris(F);
  const solids = [MAIN, ANNEX, LIB, rect(138.6, 3.1, 145.9, 6.9)].map((r) => r.map(([x, z]) => [x, z]));
  solids.push({ poly: PU, baseY: -0.4, topY: UP, surface: 'concrete', noProxy: true }); // the SE plaza walks at UP (its curved steps are boxes)
  const clear = [[[104, -70], [178.8, -70], [178.8, 14], [104, 14]]];
  // room-kit interior from the FMS plan (auto mode: plan exits cut through the facade, stoops up to the 0.9 m floor)
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ id: ID, group, solids, clear, boxes, update() {}, view: { x: 176, z: 16, yaw: Math.atan2(-(141 - 176), -(-26 - 16)) },
    stats: { tris, trisFar, draws: near.children.length - 1 + props.children.length, drawsFar: far.children.length, trees: T.length } }, { auto: true, relevel: clear });
}
