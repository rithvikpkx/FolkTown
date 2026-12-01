// Elliott Hall of Music (OSM way/74151922, ELLT), generated in code. build(G, zone) -> { id, group, solids, update, stats }.
// A rectangular brick auditorium (56.4 x 58.6 m) with a hipped terracotta roof around a flat top (LiDAR plane 33.7 deg, flat top ~22.8 m), a fly tower on the SW-end
// corner, a low annex on the -u (NE) end, and on the +u (SW) end the two-tier semicircular apse: a lower limestone/brick ambulatory ring (R 21, coping 7.6 m) with
// window pairs and the recessed main portal on its axis, and an upper brick drum (R 18.4) with ten limestone pilasters, carved capitals, gold Art-Deco
// "PURDUE UNIVERSITY" in the frieze and "HALL OF MUSIC" on a limestone panel in the central bay, a dentil cornice and a shallow orange-red tile dome.
// The NW and SE long faces carry limestone porticoes: six fluted pilasters with flame finials, a swag-and-roundel frieze, three statue niches with carved plaques
// and three recessed bronze doors with lanterns at podium level (photos: reference/hifi-v2/exteriors/elliott).
// Plan frame: u/v axes from the OSM footprint (origin at its north vertex (-72.7,-109.4), u along the 56.4 m NW edge, v across). Measured from Street View + LiDAR + Google mesh
// where noted `m:`; `g:` = guessed. Closed solids only (walls + roofs + soffits + caps, all DoubleSide), merged per material. Near detail / far box swap at 140 m.
import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, distPath, fillPoly, ribbon, std, tex, rng } from './lib/common.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import data from './data/elliott.json';

const O = [-72.7, -109.4], U = [-0.77272841, 0.6347368], V = [0.6347368, 0.77272841];
const W = (u, v) => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const FAR = 140;
// m: hall block, eave and flat-top heights from the LiDAR planes (flat 22.5-23.5, hip 33.7 deg); g: eave 17.5, basement 5.2
const HALL = { u0: 0, u1: 56.4, v0: 0, v1: 58.6 }, EAVE = 17.5, TOP = 22.8, OV = 0.7, PL = 5.2, TAN = Math.tan((33.7 * Math.PI) / 180);
const TOWER = { u0: 34, u1: 56.4, v0: 30, v1: 58.6, top: 31 }; // g: fly tower, 31 m (LiDAR box clipped before it; aerial shows ~ +8 m over the hall roof)
// m: arc fitted to OSM ring (max u 87.5). Photos: lower ring to the coping at ~7.6 m, upper drum R ~18.4 to the cornice at ~17.2 m, shallow dome (g: rise 3.2 m)
const DRUM = { cu: 66.4, cv: 29.1, R: 21, Ru: 18.4, v0: 8, v1: 50.2, h: 7.6, hu: 17.2, Rd: 18.7, rise: 3.2 };
const ANNEX = { u0: -9.7, u1: 0, v0: 3, v1: 55.5, h: 4.2 }; // m: LiDAR flat plane 3.3-4 m

function brickTex() { // 3.2 m tile: 16 bricks x 40 courses; deep red-brown, flashed dark and purple units, grey mortar (Street View 2020: wall reads (96,80,73) with mortar, std 25)
  const R = rng(11), c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), g = c.getContext('2d');
  g.fillStyle = '#a39b8f'; g.fillRect(0, 0, 1024, 1024);
  const bw = 64, bh = 25.6;
  for (let r = 0; r < 40; r++) for (let k = -1; k < 16; k++) {
    const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(), f = R(), dk = f < 0.14 ? 0.7 : f < 0.22 ? 1.12 : 1, pu = f > 0.9 ? 12 : 0;
    g.fillStyle = `rgb(${(104 + q * 34 + pu) * dk | 0},${(42 + q * 16) * dk | 0},${(34 + q * 12 + pu) * dk | 0})`; g.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
  }
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '20,8,6' : '190,150,120'},.05)`; g.fillRect(R() * 1024, R() * 1024, 150 + R() * 250, 120 + R() * 300); } // large-scale weathering patches
  return c;
}
function tileTex(bright = false) { // 1 m clay tile, 5 courses (bright: the apse dome's orange-red barrel tile, photos)
  const R = rng(bright ? 9 : 5), c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d');
  g.fillStyle = bright ? '#7c3018' : '#6a3224'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 5; r++) for (let k = -1; k < 5; k++) {
    const q = R(), x = k * 51.2 + (r % 2 ? 25 : 0);
    g.fillStyle = bright ? `rgb(${188 + q * 34 | 0},${84 + q * 24 | 0},${46 + q * 14 | 0})` : `rgb(${150 + q * 28 | 0},${68 + q * 18 | 0},${52 + q * 12 | 0})`; g.fillRect(x + 1.5, r * 51.2 + 1, 48, 47);
    g.fillStyle = 'rgba(40,12,6,.3)'; g.fillRect(x + 1.5, r * 51.2 + 42, 48, 7);
  }
  return c;
}
// gold Art-Deco lettering on a transparent 1024^2 canvas (photo 03: tall condensed caps applied to the brick): rows 0-256 "PURDUE" (apse frieze), rows 256-384
// "UNIVERSITY" (between the two central capitals), rows 384-1024 "HALL / OF / MUSIC" (central bay)
function letterTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 1024);
  const FONT = '"Futura", "Century Gothic", "Avenir Next Condensed", "Trebuchet MS", "Arial Narrow", sans-serif';
  const gold = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#fff0b4'); gr.addColorStop(0.42, '#e0ad3c'); gr.addColorStop(0.58, '#a8701a'); gr.addColorStop(1, '#f1cc68'); return gr; };
  const line = (txt, cy, px, maxW, sx = 1) => {
    g.font = `700 ${px}px ${FONT}`; g.letterSpacing = `${(px * 0.12) | 0}px`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(txt).width * sx, k = Math.min(1, maxW / Math.max(1, w));
    g.save(); g.translate(512, cy); g.scale(k * sx, 1);
    g.lineJoin = 'miter'; g.lineWidth = px * 0.075; g.strokeStyle = 'rgba(38,22,6,0.9)'; g.strokeText(txt, 0, 0);
    g.fillStyle = gold(-px / 2, px / 2); g.fillText(txt, 0, 0);
    g.restore();
  };
  // sx = canvas x-stretch that gives condensed caps once each canvas region is mapped onto its (differently proportioned) strip on the drum
  line('PURDUE', 130, 200, 1000, 0.84); line('UNIVERSITY', 320, 96, 1000, 1.4);
  line('HALL', 515, 230, 1000, 1.6); line('OF', 690, 100, 1000, 1.6); line('MUSIC', 880, 230, 1000, 1.6);
  return c;
}
const ct = (c) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = 1000; t.anisotropy = 8; t.colorSpace = 'srgb'; return t; };

let stats_trees = 0;
export async function build(G, zone) {
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const brick = std({ map: ct(brickTex()), roughness: 0.93 }), stone = std({ map: tex('hifi/elliott/limestone.jpg'), color: 0xeae4d8, roughness: 0.86 }),
    ashlar = std({ map: tex('hifi/elliott/ashlar.jpg'), color: 0xeae4d8, roughness: 0.86 }), dome = std({ map: ct(tileTex(true)), roughness: 0.62 }),
    tile = std({ map: ct(tileTex()), roughness: 0.7 }), dark = std({ color: 0x241d1a, roughness: 0.8 }), flat = std({ color: 0x8b8a86, roughness: 0.95 }),
    glass = std({ color: 0x25313a, roughness: 0.15, metalness: 0.5 }), iron = std({ color: 0x1c1c1e, roughness: 0.5, metalness: 0.6 }),
    glassHi = parallaxGlassMaterial({ room: [6.4, 3.0, 6], seed: 7, lit: 0.4, name: 'elliott_glass' }),
    bronze = std({ color: 0x4a3420, roughness: 0.42, metalness: 0.75 }), lamp = std({ color: 0xfff0cc, emissive: 0xffc46a, emissiveIntensity: 0.9, roughness: 0.4 }),
    lmap = ct(letterTex()), letters = std({ map: lmap, emissiveMap: lmap, emissive: 0x4a3410, color: 0xffffff, metalness: 0.8, roughness: 0.3, alphaTest: 0.45, ...POFF }),
    conc = std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95, ...POFF }), asph = std({ map: tex('walk/asphalt-albedo.jpg'), roughness: 0.95, ...POFF }),
    awning = std({ color: 0x1f5a3a, roughness: 0.7 }), mark = std({ color: 0xe6e4da, roughness: 0.9, ...POFF }), yel = std({ color: 0xd9b432, roughness: 0.9, ...POFF });
  lmap.wrapS = lmap.wrapT = 1001; // clamp
  const B = Object.fromEntries(Object.entries({ brick, stone, ashlar, tile, dome, dark, flat, glass, glassHi, iron, bronze, lamp, letters, conc, asph, awning, mark, yel }).map(([k, m]) => [k, new Buf(m)]));
  const F = Object.fromEntries(Object.entries({ brick, stone, tile, dome, flat, dark }).map(([k, m]) => [k + 'F', new Buf(m)])); // far LOD: closed prisms only
  const S = { brick: 1 / 3.2, stone: 1 / 2.5 };
  const wall = (buf, A, Bp, y0, y1, k) => buf.q([A[0], y0, A[1]], [Bp[0], y0, Bp[1]], [Bp[0], y1, Bp[1]], [A[0], y1, A[1]], k, k);
  const box = (buf, x0, y0, z0, x1, y1, z1, k = 1) => { // axis-aligned in world x/z, closed
    const a = [x0, z0], b = [x1, z0], c = [x1, z1], d = [x0, z1];
    wall(buf, a, b, y0, y1, k); wall(buf, b, c, y0, y1, k); wall(buf, c, d, y0, y1, k); wall(buf, d, a, y0, y1, k);
    buf.q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], k, k); buf.q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k, k);
  };
  const ubox = (buf, u0, v0, u1, v1, y0, y1, k = 1) => { // closed box in the building's u/v frame
    const c = [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
    c.forEach((p, i) => wall(buf, p, c[(i + 1) % 4], y0, y1, k));
    for (const y of [y0, y1]) buf.q([c[0][0], y, c[0][1]], [c[1][0], y, c[1][1]], [c[2][0], y, c[2][1]], [c[3][0], y, c[3][1]], k, k);
  };
  // a face runs from uv a to uv b with outward normal n (uv); P(s,y,o) = world point s m along, y up, o m out
  const face = (a, b, n) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L; return { L, P: (s, y, o = 0) => { const w = W(a[0] + du * s + n[0] * o, a[1] + dv * s + n[1] * o); return [w[0], y, w[1]]; } }; };
  const quad = (buf, f, s0, y0, s1, y1, o, k = 1) => { const so = f.so || 0; buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), k, k, [[(s0 + so) * k, y0 * k], [(s1 + so) * k, y0 * k], [(s1 + so) * k, y1 * k], [(s0 + so) * k, y1 * k]]); };
  const HOLES = new Map(); // wall with rectangular holes (windows): grid of cells, uv continuous in metres
  const hole = (f, s0, y0, s1, y1) => { if (!HOLES.has(f)) HOLES.set(f, []); HOLES.get(f).push([s0, y0, s1, y1]); };
  const holey = (buf, f, y0, y1, k) => {
    const hs = (HOLES.get(f) || []).filter((h) => h[3] > y0 && h[1] < y1), xs = [...new Set([0, f.L, ...hs.flatMap((h) => [h[0], h[2]])])].sort((a, b) => a - b), ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; if (hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3])) continue;
      quad(buf, f, xs[i], ys[j], xs[i + 1], ys[j + 1], 0, k);
    }
  };
  const sillBox = (f, s0, y0, s1, y1, o) => { // closed stone block proud of a face by o
    const P = f.P; B.stone.q(P(s0, y0, o), P(s1, y0, o), P(s1, y1, o), P(s0, y1, o), 1, 1);
    B.stone.q(P(s0, y1, 0), P(s1, y1, 0), P(s1, y1, o), P(s0, y1, o), 1, 1); B.stone.q(P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, o), P(s0, y0, o), 1, 1);
    B.stone.q(P(s0, y0, 0), P(s0, y1, 0), P(s0, y1, o), P(s0, y0, o), 1, 1); B.stone.q(P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, o), P(s1, y0, o), 1, 1);
  };
  const reveal = (f, s0, y0, s1, y1, dep, buf = B.stone) => { // four reveal faces of a rectangular opening dep m deep
    buf.q(f.P(s0, y0, 0), f.P(s0, y0, -dep), f.P(s0, y1, -dep), f.P(s0, y1, 0), 1, 1); buf.q(f.P(s1, y0, 0), f.P(s1, y0, -dep), f.P(s1, y1, -dep), f.P(s1, y1, 0), 1, 1);
    buf.q(f.P(s0, y1, 0), f.P(s1, y1, 0), f.P(s1, y1, -dep), f.P(s0, y1, -dep), 1, 1); buf.q(f.P(s0, y0, 0), f.P(s1, y0, 0), f.P(s1, y0, -dep), f.P(s0, y0, -dep), 1, 1);
  };
  const win = (f, s0, y0, s1, y1, dep = 0.25, gb = B.glass) => { // recessed window: glass at -dep, 4 stone reveals, mullion, sill and lintel
    quad(gb, f, s0, y0, s1, y1, -dep); reveal(f, s0, y0, s1, y1, dep);
    quad(B.stone, f, (s0 + s1) / 2 - 0.04, y0, (s0 + s1) / 2 + 0.04, y1, -dep + 0.02);
    quad(B.stone, f, s0, (y0 + y1) / 2 - 0.04, s1, (y0 + y1) / 2 + 0.04, -dep + 0.02); // transom
    for (const c of [s0 + 0.05, s1 - 0.25]) sillBox(f, c, y0 - 0.38, c + 0.2, y0 - 0.14, 0.12); // sill corbels
    sillBox(f, s0 - 0.12, y0 - 0.14, s1 + 0.12, y0, 0.16); sillBox(f, s0 - 0.1, y1, s1 + 0.1, y1 + 0.2, 0.1);
  };
  const fbox = (buf, f, s0, y0, s1, y1, o0, o1, k = 1) => { // closed block in a face frame, from o0 to o1 off the face
    const P = f.P;
    buf.q(P(s0, y0, o1), P(s1, y0, o1), P(s1, y1, o1), P(s0, y1, o1), k, k); buf.q(P(s1, y0, o0), P(s0, y0, o0), P(s0, y1, o0), P(s1, y1, o0), k, k);
    buf.q(P(s0, y1, o1), P(s1, y1, o1), P(s1, y1, o0), P(s0, y1, o0), k, k); buf.q(P(s0, y0, o0), P(s1, y0, o0), P(s1, y0, o1), P(s0, y0, o1), k, k);
    buf.q(P(s0, y0, o0), P(s0, y0, o1), P(s0, y1, o1), P(s0, y1, o0), k, k); buf.q(P(s1, y0, o1), P(s1, y0, o0), P(s1, y1, o0), P(s1, y1, o1), k, k);
  };
  // face-local matrix: X along the face, Y up, Z out (right-handed), origin at P(s, y, o)
  const fmat = (f, s, y, o, local) => {
    const p0 = f.P(s, y, o), px = f.P(s + 1, y, o), pz = f.P(s, y, o + 1);
    const m = new Matrix4().makeBasis(new Vector3(px[0] - p0[0], 0, px[2] - p0[2]), new Vector3(0, 1, 0), new Vector3(pz[0] - p0[0], 0, pz[2] - p0[2])).setPosition(p0[0], p0[1], p0[2]);
    return local ? m.multiply(local) : m;
  };
  const addGeo = (buf, g, m, us = 1) => { // append a three.js geometry, transformed, as flat-shaded triangles (degenerate pole triangles dropped)
    const gg = g.index ? g.toNonIndexed() : g, p = gg.attributes.position, uv = gg.attributes.uv, v = new Vector3();
    for (let i = 0; i + 2 < p.count; i += 3) {
      const t = [0, 1, 2].map((j) => { v.fromBufferAttribute(p, i + j).applyMatrix4(m); return [v.x, v.y, v.z]; });
      const ax = t[1][0] - t[0][0], ay = t[1][1] - t[0][1], az = t[1][2] - t[0][2], bx = t[2][0] - t[0][0], by = t[2][1] - t[0][1], bz = t[2][2] - t[0][2];
      if (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) < 1e-9) continue;
      const u = [0, 1, 2].map((j) => (uv ? [uv.getX(i + j) * us, uv.getY(i + j) * us] : [0, 0]));
      buf.tri(t[0], t[1], t[2], u[0], u[1], u[2]);
    }
    if (gg !== g) gg.dispose();
  };

  // ---------------- hall block (closed prism) ----------------
  const H = HALL, hc = [[H.u0, H.v0], [H.u1, H.v0], [H.u1, H.v1], [H.u0, H.v1]];
  const faces = { nw: face([H.u0, H.v0], [H.u1, H.v0], [0, -1]), se: face([H.u1, H.v1], [H.u0, H.v1], [0, 1]), sw: face([H.u1, H.v0], [H.u1, H.v1], [1, 0]), ne: face([H.u0, H.v1], [H.u0, H.v0], [-1, 0]) };
  const PN = [21, 35.6], PS = [31.4, 45.4]; // porticoes (s along each face)
  const PW = 0.95, pilX = (c0, c1) => Array.from({ length: 6 }, (_, k) => c0 + 0.25 + (k * (c1 - c0 - 0.5 - PW)) / 5); // left edge of each of the six portico pilasters
  const bayC = (c0, c1) => { const p = pilX(c0, c1); return [1, 2, 3].map((k) => (p[k] + PW + p[k + 1]) / 2); }; // the middle three bays carry niche + door
  const gaps = (f) => (f === faces.nw ? [PN] : f === faces.se ? [PS] : []);
  const cut = (f, s0, s1, pad = 0.3) => gaps(f).reduce((segs, [a, b]) => segs.flatMap(([x, y]) => (b + pad <= x || a - pad >= y ? [[x, y]] : [[x, Math.min(y, a - pad)], [Math.max(x, b + pad), y]].filter(([p, q]) => q - p > 0.05))), [[s0, s1]]);
  const WINS = [];
  // the NW/SE long-face rhythm (basement windows at 6.4 m, three window rows on 6 m piers) repeated on all four faces; the SW end wall and NE (annex) end skip what the apse / annex cover
  const dr = (f, q, y0, y1) => (f === faces.sw && q > 7 && q < 51 && y0 < EAVE) || (f === faces.ne && q > 2.5 && q < 56 && y0 < 4.6); // behind the apse (dome to ~20 m) / annex (4.2 m)
  for (const f of Object.values(faces)) {
    const lng = f === faces.nw || f === faces.se;
    for (let q = 3; q < f.L - 2; q += 6.4) { if ((f === faces.nw && q > 19 && q < 38) || (f === faces.se && ((q > 29 && q < 47) || q < 14)) || dr(f, q, 1.5)) continue; WINS.push([f, q, 1.5, q + 1.3, 3.2, 0.3]); }
    const qs = lng ? [4, 10, 16, 22, 28, 34, 40, 46, 52] : [4, 10, 16, 22, 28, 34, 40, 46, 52, 58].filter((x) => x < f.L - 3);
    for (const q of qs.filter((x) => !(f === faces.nw && x > 19 && x < 37) && !(f === faces.se && x > 29 && x < 47))) for (const [y0, y1] of [[7.4, 8.6], [10.0, 11.0], [13.0, 14.0]]) if (!dr(f, q, y0)) WINS.push([f, q, y0, q + 0.9, y1, 0.2]);
  }
  for (const [f, a, b, c, d] of WINS) hole(f, a, b, c, d);
  for (const [f, [c0, c1]] of [[faces.nw, PN], [faces.se, PS]]) for (const bc of bayC(c0, c1)) { hole(f, bc - 0.7, 1.7, bc + 0.7, 4.3); hole(f, bc - 0.6, 6.0, bc + 0.6, 10.4); } // portico doors (podium level) + statue niches
  for (const f of Object.values(faces)) {
    holey(B.ashlar, f, 0, PL, S.stone); holey(B.brick, f, PL, EAVE, S.brick); quad(F.stoneF, f, 0, 0, f.L, PL, 0, S.stone); quad(F.brickF, f, 0, PL, f.L, EAVE, 0, S.brick);
    // belt courses and frieze/cornice (m: Street View shows a string course at the basement top, one at ~half height and a deep cornice under the eave)
    for (const [y0, y1, o] of [[PL - 0.05, PL + 0.45, 0.2], [15.6, 16.4, 0.15], [16.4, EAVE, 0.45]]) sillBox(f, 0, y0, f.L, y1, o);
    for (const [a, b] of cut(f, 0, f.L)) { sillBox(f, a, 11.1, b, 11.6, 0.14); for (let s = a + 0.1; s < b - 0.35; s += 0.55) sillBox(f, s, 10.6, s + 0.28, 11.05, 0.18); } // mid belt + dentils, interrupted by the porticoes
    for (let s = 1.6; s < f.L - 1; s += 3.2) if (!gaps(f).some(([c0, c1]) => s + 0.35 > c0 - 0.6 && s < c1 + 0.6)) sillBox(f, s, PL + 0.5, s + 0.35, 15.0, 0.07); // brick piers
    for (let s = 0.4; s < f.L - 0.4; s += 0.55) sillBox(f, s, 15.15, s + 0.28, 15.6, 0.22); // dentils under the cornice
  }
  // roof: four trapezoids to the flat top + overhang soffit + fascia (closed, outer ring at EAVE - OV*TAN)
  const yo = EAVE - OV * TAN, inset = (TOP - yo) / TAN - OV;
  const out = hc.map(([u, v], i) => [u + (i === 0 || i === 3 ? -OV : OV), v + (i < 2 ? -OV : OV)]), inn = [[H.u0 + inset, H.v0 + inset], [H.u1 - inset, H.v0 + inset], [H.u1 - inset, H.v1 - inset], [H.u0 + inset, H.v1 - inset]];
  const pt = (uv, y) => { const w = W(uv[0], uv[1]); return [w[0], y, w[1]]; };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, a = pt(out[i], yo), b = pt(out[j], yo), c = pt(inn[j], TOP), d = pt(inn[i], TOP);
    const w = Math.hypot(b[0] - a[0], b[2] - a[2]), hh = Math.hypot((c[0] + d[0] - a[0] - b[0]) / 2, c[1] - a[1], (c[2] + d[2] - a[2] - b[2]) / 2), off = (w - Math.hypot(c[0] - d[0], c[2] - d[2])) / 2;
    B.tile.q(a, b, c, d, 1, 1, [[0, 0], [w, 0], [w - off, hh], [off, hh]]); F.tileF.q(a, b, c, d, 1, 1, [[0, 0], [w, 0], [w - off, hh], [off, hh]]);
    const e0 = pt(hc[i], EAVE), e1 = pt(hc[j], EAVE), o0 = pt(out[i], yo), o1 = pt(out[j], yo);
    B.dark.q(e0, e1, o1, o0, 1, 1); B.dark.q(o0, o1, [o1[0], yo + 0.5, o1[2]], [o0[0], yo + 0.5, o0[2]], 1, 1); // soffit + fascia
    for (let s = 0.15; s < w - 0.15; s += 0.3) { // raised tile seams every 0.3 m up the slope
      const t = s / w, base = [a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t], topP = [d[0] + (c[0] - d[0]) * t, TOP, d[2] + (c[2] - d[2]) * t];
      const nx = (-(b[2] - a[2]) / w) * 0.03, nz = ((b[0] - a[0]) / w) * 0.03;
      B.tile.q([base[0] - nx, base[1] + 0.04, base[2] - nz], [base[0] + nx, base[1] + 0.04, base[2] + nz], [topP[0] + nx, topP[1] + 0.04, topP[2] + nz], [topP[0] - nx, topP[1] + 0.04, topP[2] - nz], 0.2, 0.2);
    }
  }
  const topPts = inn.map((p) => W(p[0], p[1]));
  fillPoly(B.flat, topPts, TOP, 0.3); fillPoly(F.flatF, topPts, TOP, 0.3);
  const rr = rng(3); // g: rooftop plant
  for (let i = 0; i < 6; i++) { const [x, z] = W(inn[0][0] + 3 + rr() * 24, inn[0][1] + 3 + rr() * 34); box(B.flat, x, TOP, z, x + 1.5 + rr() * 2.5, TOP + 1 + rr() * 1.2, z + 1.5 + rr() * 2, 0.4); }

  // ---------------- fly tower (g footprint; brick, flat dark roof) ----------------
  { const T = TOWER, tc = [[T.u0, T.v0], [T.u1, T.v0], [T.u1, T.v1], [T.u0, T.v1]];
    const tf = [face([T.u0, T.v0], [T.u1, T.v0], [0, -1]), face([T.u1, T.v0], [T.u1, T.v1], [1, 0]), face([T.u1, T.v1], [T.u0, T.v1], [0, 1]), face([T.u0, T.v1], [T.u0, T.v0], [-1, 0])];
    for (const f of tf) {
      quad(B.brick, f, 0, EAVE - 0.3, f.L, T.top, 0, S.brick); quad(F.brickF, f, 0, EAVE - 0.3, f.L, T.top, 0, S.brick);
      for (let q = 0.4; q < f.L - 0.4; q += 0.55) sillBox(f, q, T.top - 2.0, q + 0.28, T.top - 1.45, 0.2); sillBox(f, 0, T.top - 1.4, f.L, T.top - 0.9, 0.18); sillBox(f, 0, T.top - 0.9, f.L, T.top, 0.4); sillBox(f, 0, 23.0, f.L, 23.5, 0.14);
    }
    for (const f of tf) { sillBox(f, 0, EAVE - 0.55, f.L, EAVE - 0.2, 0.3); sillBox(f, 0, EAVE - 0.2, f.L, EAVE + 0.35, 0.55); sillBox(f, 0, EAVE + 5.5, f.L, EAVE + 5.8, 0.18); } // setback cornice where the fly tower leaves the hall wall + a belt course
    const tp = tc.map(([u, v]) => W(u, v)); fillPoly(B.dark, tp, T.top, 0.3); fillPoly(F.darkF, tp, T.top, 0.3);
  }

  // ---------------- apse (photos): lower ambulatory ring R 21 (ashlar + brick, coping 7.6), upper drum R 18.4 (brick, 12 pilaster strips, cornice 17.2), tile dome; straight infill to the hall wall ----------------
  const APSE = [];
  { const D = DRUM, NS = 36, A0 = -Math.PI / 2, ang = (k) => A0 + (Math.PI * k) / NS, deg = (k) => -87.5 + 5 * k, Ru = D.Ru, y0u = D.h - 0.1, U0 = H.u1;
    const ap = (r, a) => [D.cu + r * Math.cos(a), D.cv + r * Math.sin(a)];
    const P3 = (r, a, y) => { const w = W(...ap(r, a)); return [w[0], y, w[1]]; };
    const seg = (r, k) => { const a = ang(k), b = ang(k + 1), m = (a + b) / 2, f = face(ap(r, a), ap(r, b), [Math.cos(m), Math.sin(m)]); f.so = k * f.L; return f; };
    const ring = (buf, r0, r1, y0, y1, k = 1, a0 = A0, a1 = -A0, n = NS) => { // closed curved band (annular sector); outer-face uv continuous in metres
      for (let i = 0; i < n; i++) {
        const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, s0 = r1 * (a - a0), s1 = r1 * (b - a0);
        buf.q(P3(r1, a, y0), P3(r1, b, y0), P3(r1, b, y1), P3(r1, a, y1), k, k, [[s0 * k, y0 * k], [s1 * k, y0 * k], [s1 * k, y1 * k], [s0 * k, y1 * k]]);
        buf.q(P3(r0, b, y0), P3(r0, a, y0), P3(r0, a, y1), P3(r0, b, y1), k, k);
        buf.q(P3(r0, a, y1), P3(r1, a, y1), P3(r1, b, y1), P3(r0, b, y1), k, k); buf.q(P3(r0, b, y0), P3(r1, b, y0), P3(r1, a, y0), P3(r0, a, y0), k, k);
      }
      for (const a of [a0, a1]) buf.q(P3(r0, a, y0), P3(r1, a, y0), P3(r1, a, y1), P3(r0, a, y1), k, k);
    };
    const band = (buf, r0, r1, y0, y1, k = 1) => { ring(buf, r0, r1, y0, y1, k); ubox(buf, U0, D.cv - r1, D.cu, D.cv - r0, y0, y1, k); ubox(buf, U0, D.cv + r0, D.cu, D.cv + r1, y0, y1, k); }; // + the straight infill runs
    const infill = (r) => [face([U0, D.cv - r], [D.cu, D.cv - r], [0, -1]), face([D.cu, D.cv + r], [U0, D.cv + r], [0, 1])];

    // lower ring: ground windows in the ashlar, window pairs in the brick band (glass rooms above the basement), none at the portal (|a| < 12 deg) or by the hall
    const lowW = (f, c) => { hole(f, c - 0.5, 1.0, c + 0.5, 3.4); hole(f, c - 0.42, 5.1, c + 0.42, 6.6); };
    const lowD = (f, c) => { win(f, c - 0.5, 1.0, c + 0.5, 3.4, 0.3); win(f, c - 0.42, 5.1, c + 0.42, 6.6, 0.25, B.glassHi); };
    for (let k = 0; k < NS; k++) {
      const f = seg(D.R, k), c = f.L / 2, d = Math.abs(deg(k)), w = d >= 12 && d <= 75;
      if (w) lowW(f, c);
      holey(B.ashlar, f, 0, 4.4, S.stone); holey(B.brick, f, 4.4, 7.1, S.brick);
      if (w) lowD(f, c);
      const a = W(...ap(D.R, ang(k))), b = W(...ap(D.R, ang(k + 1))); wall(F.stoneF, a, b, 0, 4.4, S.stone); wall(F.brickF, a, b, 4.4, D.h, S.brick);
    }
    for (const f of infill(D.R)) {
      for (const c of [3, 7]) lowW(f, c);
      holey(B.ashlar, f, 0, 4.4, S.stone); holey(B.brick, f, 4.4, 7.1, S.brick);
      for (const c of [3, 7]) lowD(f, c);
      quad(F.stoneF, f, 0, 0, f.L, 4.4, 0, S.stone); quad(F.brickF, f, 0, 4.4, f.L, D.h, 0, S.brick);
    }
    band(B.stone, D.R - 0.05, D.R + 0.12, 0, 0.5); band(B.stone, D.R - 0.05, D.R + 0.12, 4.3, 4.6); band(B.stone, D.R - 0.15, D.R + 0.3, 7.1, D.h); // plinth, belt, coping
    { const roof = [], A = [];
      for (let k = 0; k <= NS; k++) roof.push(ap(D.R - 0.15, ang(k)));
      roof.push([U0, D.cv + D.R - 0.15], [U0, D.cv + Ru]); for (let k = NS; k >= 0; k--) roof.push(ap(Ru, ang(k))); roof.push([U0, D.cv - Ru], [U0, D.cv - D.R + 0.15]);
      for (const p of roof) A.push(W(p[0], p[1]));
      fillPoly(B.flat, A, y0u, 0.3); fillPoly(F.flatF, A, D.h, 0.3);
    }

    // main portal on the apse axis (SW): fluted stepped limestone jambs, carved tablet, recessed bronze double doors under a grilled transom, sconces, landing + 3 steps
    const tf = face([D.cu + D.R, D.cv - 3], [D.cu + D.R, D.cv + 3], [1, 0]);
    fbox(B.stone, tf, -1.0, 0, 7.0, 0.6, -0.4, 1.8);
    for (const [h, o0, o1] of [[0.45, 1.8, 2.2], [0.3, 2.2, 2.6], [0.15, 2.6, 3.0]]) fbox(B.stone, tf, -1.0, 0, 7.0, h, o0, o1);
    for (const [s0, s1] of [[0.6, 1.5], [4.5, 5.4]]) {
      fbox(B.stone, tf, s0, 0.6, s1, 5.6, -0.4, 0.9); fbox(B.stone, tf, s0 - 0.08, 0.6, s1 + 0.08, 1.0, -0.4, 1.0);
      for (let i = 0; i < 3; i++) { const x = s0 + 0.15 + i * 0.25; fbox(B.stone, tf, x, 4.5 - i * 0.3, x + 0.1, 5.4, 0.9, 0.97); } // stepped Art-Deco ribs at the jamb heads (photo 02)
    }
    for (const [s0, s1] of [[1.5, 1.8], [4.2, 4.5]]) fbox(B.stone, tf, s0, 0.6, s1, 5.4, -0.4, 0.55); // stepped inner jamb
    fbox(B.stone, tf, 1.5, 5.4, 4.5, 5.6, -0.4, 0.55); fbox(B.stone, tf, 0.6, 5.6, 5.4, 6.5, -0.4, 0.9); // head + lintel
    fbox(B.stone, tf, 2.4, 5.75, 3.6, 6.35, 0.9, 0.98); fbox(B.stone, tf, 2.6, 5.85, 3.4, 6.25, 0.98, 1.03); // carved tablet
    fbox(B.stone, tf, 0.35, 6.5, 5.65, 6.75, -0.4, 1.1); fbox(B.stone, tf, 0.5, 6.75, 5.5, 7.0, -0.4, 0.95); // cornice
    fbox(B.stone, tf, 1.8, 4.3, 4.2, 5.4, -0.4, 0.1); // panel over the transom
    quad(B.glass, tf, 1.8, 3.75, 4.2, 4.3, 0.1); fbox(B.bronze, tf, 1.8, 3.62, 4.2, 3.75, -0.4, 0.18);
    for (let x = 2.1; x < 4.2; x += 0.3) fbox(B.bronze, tf, x - 0.025, 3.75, x + 0.025, 4.3, 0.1, 0.15); // transom grille
    fbox(B.bronze, tf, 1.8, 0.6, 4.2, 3.62, -0.4, 0.1); // door leaves
    for (const [s0, s1] of [[2.0, 2.85], [3.15, 4.0]]) { quad(B.glass, tf, s0, 1.55, s1, 3.35, 0.11); fbox(B.bronze, tf, s0, 0.8, s1, 1.3, 0.1, 0.13); } // lites + kick panels
    fbox(B.bronze, tf, 2.97, 0.6, 3.03, 3.62, 0.1, 0.15); for (const x of [2.86, 3.08]) fbox(B.bronze, tf, x, 1.9, x + 0.06, 2.5, 0.15, 0.22); // meeting stile + pulls
    for (const x of [1.05, 4.95]) { // bronze sconces on the jambs
      fbox(B.bronze, tf, x - 0.05, 3.4, x + 0.05, 3.6, 0.9, 1.1); fbox(B.bronze, tf, x - 0.17, 3.55, x + 0.17, 3.65, 1.0, 1.3);
      fbox(B.lamp, tf, x - 0.14, 3.65, x + 0.14, 4.1, 1.03, 1.27); fbox(B.bronze, tf, x - 0.18, 4.1, x + 0.18, 4.2, 1.0, 1.3);
    }
    const fp = (s0, o0, s1, o1) => [tf.P(s0, 0, o0), tf.P(s1, 0, o0), tf.P(s1, 0, o1), tf.P(s0, 0, o1)].map((p) => [p[0], p[2]]);
    APSE.push({ poly: fp(-1, -0.4, 7, 1.8), topY: 0.6, noNav: true }, { poly: fp(-1, 1.8, 7, 2.2), topY: 0.45, noNav: true }, { poly: fp(-1, 2.2, 7, 2.6), topY: 0.3, noNav: true }, { poly: fp(-1, 2.6, 7, 3.0), topY: 0.15, noNav: true });
    APSE.push({ poly: fp(0.52, -0.4, 1.8, 1.0), topY: 7.0 }, { poly: fp(4.2, -0.4, 5.48, 1.0), topY: 7.0 }, { poly: fp(1.8, -0.4, 4.2, 0.1), topY: 7.0 });

    // upper drum (photo 01): plain brick, twelve flat limestone pilaster strips (15 deg apart, the central bay on the axis) with carved square capitals at the
    // string course, paired vent slots in the frieze, dentil cornice
    for (let k = 0; k < NS; k++) {
      const f = seg(Ru, k), c = f.L / 2, pil = k % 3 === 1;
      quad(B.brick, f, 0, y0u, f.L, 16.5, 0, S.brick);
      if (pil) {
        fbox(B.stone, f, c - 0.56, y0u, c + 0.56, 8.0, 0, 0.2); fbox(B.stone, f, c - 0.48, 8.0, c + 0.48, 13.4, 0, 0.12);
        fbox(B.stone, f, c - 0.6, 13.4, c + 0.6, 14.2, 0, 0.24); fbox(B.stone, f, c - 0.36, 13.55, c + 0.36, 14.05, 0.24, 0.3); fbox(B.stone, f, c - 0.18, 13.68, c + 0.18, 13.92, 0.3, 0.35); // carved capital
      } else if (k < 15 || k > 20) for (const x of [-0.32, 0.18]) fbox(B.dark, f, c + x, 14.8, c + x + 0.14, 15.75, -0.02, 0.01); // frieze vents
      for (let i = 0; i < 3; i++) { const s = (f.L * (i + 0.5)) / 3; fbox(B.stone, f, s - 0.12, 16.5, s + 0.12, 16.78, 0, 0.3); } // dentils
      const a = W(...ap(Ru, ang(k))), b = W(...ap(Ru, ang(k + 1))); wall(F.brickF, a, b, y0u, D.hu, S.brick);
    }
    for (const f of infill(Ru)) {
      quad(B.brick, f, 0, y0u, f.L, 16.5, 0, S.brick); quad(F.brickF, f, 0, y0u, f.L, D.hu, 0, S.brick);
      for (let s = 0.3; s < f.L - 0.3; s += 0.64) fbox(B.stone, f, s, 16.5, s + 0.26, 16.8, 0, 0.32);
    }
    band(B.stone, Ru - 0.05, Ru + 0.2, y0u, 7.9); band(B.stone, Ru - 0.05, Ru + 0.32, 14.2, 14.45); band(B.stone, Ru - 0.3, Ru + 0.25, 16.2, 16.5); // base, string course, bed mould
    band(B.stone, Ru - 0.3, Ru + 0.05, 16.5, 16.8); band(B.stone, Ru - 0.3, Ru + 0.6, 16.8, D.hu); // dentil backing, corona

    // gold Art-Deco lettering (photo 03), applied to the brick: PURDUE across the frieze, UNIVERSITY between the central capitals, HALL / OF / MUSIC in the central bay
    const deg2 = Math.PI / 180;
    const strip = (r, a0, a1, y0, y1, v0, v1, n) => { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n; B.letters.q(P3(r, a, y0), P3(r, b, y0), P3(r, b, y1), P3(r, a, y1), 1, 1, [[i / n, v0], [(i + 1) / n, v0], [(i + 1) / n, v1], [i / n, v1]]); } };
    strip(Ru + 0.04, -11.5 * deg2, 11.5 * deg2, 14.55, 16.1, 0.75, 1, 12); strip(Ru + 0.04, -5.4 * deg2, 5.4 * deg2, 13.5, 14.15, 0.625, 0.75, 6); strip(Ru + 0.04, -5.4 * deg2, 5.4 * deg2, 8.4, 13.2, 0, 0.625, 6);

    // dome: shallow spherical cap (rise 3.2 m) over the semicircle, the same section run straight back over the infill to the hall
    const Rs = (D.Rd ** 2 + D.rise ** 2) / (2 * D.rise), yc = D.hu + D.rise - Rs, pm = Math.asin(D.Rd / Rs);
    const domeInto = (buf, n, nj) => {
      const rj = (j) => Rs * Math.sin(pm * (1 - j / nj)), yj = (j) => yc + Rs * Math.cos(pm * (1 - j / nj)), sj = (j) => (Rs * pm * j) / nj;
      for (let j = 0; j < nj; j++) {
        const r0 = rj(j), r1 = rj(j + 1), y0 = yj(j), y1 = yj(j + 1), t0 = sj(j), t1 = sj(j + 1);
        for (let i = 0; i < n; i++) {
          const a = A0 + (Math.PI * i) / n, b = A0 + (Math.PI * (i + 1)) / n, u00 = r0 * (a - A0), u01 = r0 * (b - A0), u10 = r1 * (a - A0), u11 = r1 * (b - A0);
          if (j === nj - 1) buf.tri(P3(r0, a, y0), P3(r0, b, y0), P3(0, a, y1), [u00, t0], [u01, t0], [(u00 + u01) / 2, t1]);
          else buf.q(P3(r0, a, y0), P3(r0, b, y0), P3(r1, b, y1), P3(r1, a, y1), 1, 1, [[u00, t0], [u01, t0], [u11, t1], [u10, t1]]);
        }
        for (const sd of [-1, 1]) { // barrel run: u from the hall wall to the dome centre
          const L = D.cu - U0, A = pt([U0, D.cv + sd * r0], y0), Bq = pt([D.cu, D.cv + sd * r0], y0), C = pt([D.cu, D.cv + sd * r1], y1), Dq = pt([U0, D.cv + sd * r1], y1);
          buf.q(A, Bq, C, Dq, 1, 1, [[0, t0], [L, t0], [L, t1], [0, t1]]);
        }
      }
    };
    domeInto(B.dome, 36, 9); domeInto(F.domeF, 18, 4);
    for (let i = 1; i < 12; i++) { const a = A0 + (Math.PI * i) / 12; for (let j = 0; j < 6; j++) { const p0 = pm * (1 - j / 6), p1 = pm * (1 - (j + 1) / 6), q0 = P3(Rs * Math.sin(p0), a, yc + Rs * Math.cos(p0) + 0.05), q1 = P3(Rs * Math.sin(p1), a, yc + Rs * Math.cos(p1) + 0.05), nx = -Math.sin(a), nz = Math.cos(a), wv = W(nx * 0.09, nz * 0.09), w0 = W(0, 0), dx = wv[0] - w0[0], dz = wv[1] - w0[1]; B.dome.q([q0[0] - dx, q0[1], q0[2] - dz], [q0[0] + dx, q0[1], q0[2] + dz], [q1[0] + dx, q1[1], q1[2] + dz], [q1[0] - dx, q1[1], q1[2] - dz], 0.3, 0.3); } } // raised hip ribs on the tile
    // brick backing wall where the apse meets the hall roof (photos: the dome reads against the hall's SW gable wall)
    ubox(B.brick, 53, D.v0, U0, TOWER.v0, EAVE - 0.3, 21.0, S.brick); ubox(B.stone, 52.85, D.v0 - 0.15, U0 + 0.15, TOWER.v0, 21.0, 21.5, S.stone); ubox(F.brickF, 53, D.v0, U0, TOWER.v0, EAVE - 0.3, 21.5, S.brick);
  }

  // ---------------- annex (m: LiDAR flat 3.3-4 m) ----------------
  { const A = ANNEX; ubox(F.brickF, A.u0, A.v0, A.u1, A.v1, 0, A.h, S.brick); ubox(B.dark, A.u0, A.v0, A.u1, A.v1, 0, 0.01, 1); const c = [W(A.u0, A.v0), W(A.u1, A.v0), W(A.u1, A.v1), W(A.u0, A.v1)]; B.flat.q([c[0][0], A.h, c[0][1]], [c[1][0], A.h, c[1][1]], [c[2][0], A.h, c[2][1]], [c[3][0], A.h, c[3][1]], 0.3, 0.3); } // annex (m: LiDAR flat 3.3-4 m): walls with windows are drawn below, with the other faces

  // ---------------- porticoes (photos; m: Street View shows one on each long face): podium + stair, six fluted limestone pilasters with flame finials, a swag-and-roundel
  // frieze, three niches with standing statues under carved plaques, three recessed bronze doors at podium level with lanterns between ----------------
  const STAT = [ // a robed standing figure (local: x right, y up, z out; feet at the origin, ~3.1 m), flattened into the niche when placed
    [new LatheGeometry([[0, 0], [0.4, 0], [0.42, 0.14], [0.36, 0.9], [0.29, 1.6], [0.26, 2.05], [0.33, 2.4], [0.35, 2.55], [0.17, 2.7], [0, 2.72]].map(([x, y]) => new Vector2(x, y)), 10), new Matrix4()],
    [new CylinderGeometry(0.08, 0.09, 0.16, 6), new Matrix4().makeTranslation(0, 2.76, 0)],
    [new SphereGeometry(0.19, 8, 6), new Matrix4().makeTranslation(0, 2.95, 0.02)],
    [new CylinderGeometry(0.08, 0.1, 1.0, 6), new Matrix4().makeTranslation(-0.38, 2.02, 0).multiply(new Matrix4().makeRotationZ(-0.08))], // arm at the side
    [new CylinderGeometry(0.08, 0.1, 1.0, 6), new Matrix4().makeTranslation(0.38, 2.02, 0.03).multiply(new Matrix4().makeRotationZ(0.08))], // other arm
    [new CylinderGeometry(0.05, 0.05, 0.3, 6), new Matrix4().makeTranslation(0.42, 1.5, 0.1).multiply(new Matrix4().makeRotationX(Math.PI / 2))], // scroll in hand (photo 05)
    [new CylinderGeometry(0.3, 0.33, 0.06, 10), new Matrix4().makeTranslation(0, 1.72, 0)], // girdle
  ];
  const FLAME = new LatheGeometry([[0, 0], [0.24, 0], [0.24, 0.1], [0.12, 0.16], [0.2, 0.34], [0.17, 0.52], [0.1, 0.7], [0.04, 0.86], [0, 0.95]].map(([x, y]) => new Vector2(x, y)), 8);
  const ROUND = new CylinderGeometry(0.26, 0.26, 0.06, 12).applyMatrix4(new Matrix4().makeRotationX(Math.PI / 2));
  const SWAG = new TorusGeometry(0.5, 0.06, 4, 10, Math.PI).applyMatrix4(new Matrix4().makeRotationZ(Math.PI));
  const portico = (f, c0, c1) => {
    sillBox(f, c0 - 0.8, 0, c1 + 0.8, 1.7, 3.6);
    for (let k = 0; k < 6; k++) sillBox(f, c0 + 0.2, k * 0.28, c1 - 0.2, (k + 1) * 0.28, 3.6 + (6 - k) * 0.42);
    const px = pilX(c0, c1), bc = bayC(c0, c1);
    px.forEach((x, k) => {
      fbox(B.stone, f, x - 0.08, PL + 0.45, x + PW + 0.08, PL + 0.85, 0, 0.58); fbox(B.stone, f, x, PL + 0.85, x + PW, 11.8, 0, 0.5); // pilaster on the limestone base (photo 04)
      fbox(B.stone, f, x - 0.1, 11.8, x + PW + 0.1, 12.6, 0, 0.62); fbox(B.stone, f, x + 0.18, 11.95, x + PW - 0.18, 12.45, 0.62, 0.68); // carved capital
      addGeo(B.stone, ROUND, fmat(f, x + PW / 2, 13.1, 0.55)); // frieze roundel over each pilaster
      fbox(B.stone, f, x + 0.12, 13.95, x + PW - 0.12, 14.2, 0.15, 0.75); addGeo(B.stone, FLAME, fmat(f, x + PW / 2, 14.2, 0.45)); // flame finial on a block
      if (k > 0 && k < 5) { // bronze lanterns on the base between the doors (photo 04)
        const cx = x + PW / 2;
        fbox(B.bronze, f, cx - 0.04, 2.9, cx + 0.04, 3.05, 0, 0.15); fbox(B.bronze, f, cx - 0.15, 3.0, cx + 0.15, 3.1, 0.08, 0.38);
        fbox(B.lamp, f, cx - 0.12, 3.1, cx + 0.12, 3.5, 0.11, 0.35); fbox(B.bronze, f, cx - 0.16, 3.5, cx + 0.16, 3.6, 0.08, 0.39);
      }
    });
    fbox(B.stone, f, c0 - 0.3, 12.6, c1 + 0.3, 13.6, 0, 0.55); // frieze
    for (let k = 0; k < 5; k++) addGeo(B.stone, SWAG, fmat(f, (px[k] + PW + px[k + 1]) / 2, 13.38, 0.55)); // swags
    fbox(B.stone, f, c0 - 0.5, 13.6, c1 + 0.5, 13.95, 0, 0.8); // cornice
    bc.forEach((c, i) => {
      quad(B.brick, f, c - 0.6, 6.0, c + 0.6, 10.4, -0.6, S.brick); reveal(f, c - 0.6, 6.0, c + 0.6, 10.4, 0.6); // brick-backed niche (photo 05)
      fbox(B.stone, f, c - 0.74, 5.85, c + 0.74, 6.0, 0, 0.14); fbox(B.stone, f, c - 0.74, 6.0, c - 0.6, 10.4, 0, 0.12); fbox(B.stone, f, c + 0.6, 6.0, c + 0.74, 10.4, 0, 0.12); fbox(B.stone, f, c - 0.8, 10.4, c + 0.8, 10.58, 0, 0.16);
      fbox(B.stone, f, c - 0.45, 6.0, c + 0.45, 6.35, -0.6, -0.12); // pedestal
      const loc = new Matrix4().makeScale(i === 1 ? -0.95 : 0.95, 1, 0.62);
      for (const [g, lm] of STAT) addGeo(B.stone, g, fmat(f, c, 6.35, -0.34, loc.clone()).multiply(lm), 2);
      fbox(B.stone, f, c - 0.5, 10.75, c + 0.5, 11.65, 0, 0.1); fbox(B.stone, f, c - 0.34, 10.9, c + 0.34, 11.5, 0.1, 0.16); // carved plaque
      quad(B.bronze, f, c - 0.7, 1.7, c + 0.7, 4.3, -0.5); reveal(f, c - 0.7, 1.7, c + 0.7, 4.3, 0.5); // recessed bronze door
      quad(B.glass, f, c - 0.56, 3.45, c + 0.56, 4.15, -0.48); fbox(B.bronze, f, c - 0.03, 1.7, c + 0.03, 3.4, -0.5, -0.46);
      for (const [y0, y1] of [[1.9, 2.6], [2.75, 3.3]]) { fbox(B.bronze, f, c - 0.58, y0, c - 0.1, y1, -0.5, -0.46); fbox(B.bronze, f, c + 0.1, y0, c + 0.58, y1, -0.5, -0.46); } // raised panels
      fbox(B.stone, f, c - 0.85, 4.3, c + 0.85, 4.6, 0, 0.15); // lintel
    });
  };
  portico(faces.nw, PN[0], PN[1]); portico(faces.se, PS[0], PS[1]);
  for (const g of [...STAT.map((s) => s[0]), FLAME, ROUND, SWAG]) g.dispose();
  for (const [f, a, b, c, d, dep] of WINS) win(f, a, b, c, d, dep, b >= PL ? B.glassHi : B.glass);
  { const f = faces.se; // entrance stair with iron rails and planter at the tower end, green awning just before the portico (m: Street View frame XvC h0); s counts from the +u end
    for (let k = 0; k < 5; k++) sillBox(f, 3.0, k * 0.2, 11, (k + 1) * 0.2, 0.9 + (5 - k) * 0.5);
    for (const s of [2.8, 11.2]) sillBox(f, s - 0.05, 0, s + 0.05, 1.8, 3.6);
    sillBox(f, 11.8, 0, 17, 0.9, 3.4);
    const a0 = 24.4, a1 = 30.2; sillBox(f, a0 - 0.3, 3.1, a1 + 0.3, 3.35, 2.7);
    B.awning.q(f.P(a0, 3.35, 0), f.P(a1, 3.35, 0), f.P(a1, 3.9, 2.7), f.P(a0, 3.9, 2.7), 1, 1); B.awning.q(f.P(a0, 3.1, 2.7), f.P(a1, 3.1, 2.7), f.P(a1, 3.9, 2.7), f.P(a0, 3.9, 2.7), 1, 1);
    for (const s of [a0, a1]) { const q = f.P(s, 0, 2.6); box(B.iron, q[0] - 0.05, 0, q[2] - 0.05, q[0] + 0.05, 3.4, q[2] + 0.05, 1); }
  }
  // ---------------- all faces: stepped corner under the tower, stone pilaster strips, annex windows, tower and drum belts (m: Street View gd8 h90 shows the stepped cornice/setback at the tower corner, the cream pilaster strip and dentil belts) ----------------
  { const f = faces.sw; // SW end wall: two limestone pilaster strips above the drum, as on the long faces
    for (const s0 of [4.0, 54.0]) sillBox(f, s0, PL + 0.5, s0 + 0.8, 15.0, 0.1);
    for (const [k, w] of [[0, 1.5], [1, 1.1], [2, 0.7]]) { // stepped corner: three nested brick/stone quoin stacks at the tower corner (u1, v1)
      const c = W(H.u1, H.v1), h = EAVE - k * 0.55, o = 0.42 - k * 0.14;
      box(k ? B.stone : B.brick, c[0] - (k === 0 ? 0.1 : 0) - o * 0.8, 0, c[1] - o * 0.6, c[0] + o * 0.8, h, c[1] + o * 0.6, 1); void w;
    }
  }
  // limestone quoins (alternating long/short blocks) up every corner of the hall and fly tower, and blind brick panels with stone frames on the fly tower faces (m: Street View gd8 h90 shows quoined corners and the paneled tower)
  const quoin = (cu, cv, su, sv, y0, y1) => { for (let k = 0, y = y0; y + 0.55 < y1; k++, y += 0.62) { const wu = k % 2 ? 0.95 : 0.55, wv = k % 2 ? 0.55 : 0.95, a = [cu - su * wu, cu + su * 0.08].sort((x, z) => x - z), b = [cv - sv * wv, cv + sv * 0.08].sort((x, z) => x - z); ubox(B.stone, a[0], b[0], a[1], b[1], y, y + 0.55, S.stone); } };
  for (const [cu, cv, su, sv] of [[0, 0, -1, -1], [56.4, 0, 1, -1], [56.4, 58.6, 1, 1], [0, 58.6, -1, 1]]) quoin(cu, cv, su, sv, PL + 0.5, EAVE - 0.7);
  for (const [cu, cv, su, sv] of [[34, 30, -1, -1], [56.4, 30, 1, -1], [56.4, 58.6, 1, 1], [34, 58.6, -1, 1]]) quoin(cu, cv, su, sv, EAVE + 0.5, TOWER.top - 2.2);
  for (const f of [face([34, 30], [56.4, 30], [0, -1]), face([56.4, 30], [56.4, 58.6], [1, 0]), face([56.4, 58.6], [34, 58.6], [0, 1]), face([34, 58.6], [34, 30], [-1, 0])])
    for (let s0 = 1.6; s0 + 2.2 < f.L; s0 += 3.1) for (const [y0, y1] of [[EAVE + 1.5, EAVE + 6.5], [EAVE + 8, EAVE + 11.5]]) { // frame of four thin stone strips round a recessed panel
      sillBox(f, s0, y0, s0 + 2.2, y0 + 0.18, 0.1); sillBox(f, s0, y1 - 0.18, s0 + 2.2, y1, 0.1); sillBox(f, s0, y0, s0 + 0.18, y1, 0.1); sillBox(f, s0 + 2.02, y0, s0 + 2.2, y1, 0.1);
    }
  { const A = ANNEX, af = [face([A.u0, A.v0], [A.u1, A.v0], [0, -1]), face([A.u1, A.v1], [A.u0, A.v1], [0, 1]), face([A.u0, A.v1], [A.u0, A.v0], [-1, 0])];
    for (const f of af) { // annex: windows at the basement rhythm, stone cornice and plinth on its three free faces
      for (let q = 3; q < f.L - 2; q += 6.4) hole(f, q, 1.2, q + 1.3, 2.9);
      holey(B.brick, f, 0, A.h, S.brick);
      for (let q = 3; q < f.L - 2; q += 6.4) win(f, q, 1.2, q + 1.3, 2.9, 0.3);
      sillBox(f, 0, 3.55, f.L, 4.2, 0.3); sillBox(f, 0, 0, f.L, 0.6, 0.08);
    }
  }
  // ---------------- site: paving from OSM within 130 m ----------------
  const cx = W(40, 40);
  for (const p of data.paths) {
    if (!p.points.some(([x, z]) => Math.hypot(x - cx[0], z - cx[1]) < 130) || p.hw === 'steps') continue;
    const road = p.kind === 'road' && p.hw !== 'pedestrian', w = p.hw === 'service' ? 5.5 : road ? 7 : p.hw === 'pedestrian' ? 4.5 : p.hw === 'cycleway' ? 2.6 : 2.4;
    ribbon(road ? B.asph : B.conc, p.points, w, 0.05, 0.35);
  }

  // ---------------- lot markings: white stall lines both sides of the service/parking aisles, a yellow curb dash at the SE entrance drive (m: Street View HwF h180, gd8 h90 show a striped lot and yellow curb beside the building) ----------------
  for (const p of data.paths) {
    if (p.kind !== 'road' || p.hw !== 'service' || !p.points.some(([x, z]) => Math.hypot(x - cx[0], z - cx[1]) < 60)) continue;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const [x0, z0] = p.points[i], [x1, z1] = p.points[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 6) continue;
      const ux = (x1 - x0) / L, uz = (z1 - z0) / L, nx = -uz, nz = ux;
      for (let t = 1.5; t < L - 1; t += 2.7) for (const sd of [-1, 1]) {
        const bx = x0 + ux * t + nx * sd * 2.8, bz = z0 + uz * t + nz * sd * 2.8; if (Math.hypot(bx - cx[0], bz - cx[1]) > 70) continue;
        const ex = bx + nx * sd * 4.8, ez = bz + nz * sd * 4.8, hw = 0.06; // stall line 4.8 m long, 0.12 m wide
        B.mark.q([bx - ux * hw, 0.07, bz - uz * hw], [ex - ux * hw, 0.07, ez - uz * hw], [ex + ux * hw, 0.07, ez + uz * hw], [bx + ux * hw, 0.07, bz + uz * hw], 1, 1);
      }
      if (Math.hypot(x0 - cx[0], z0 - cx[1]) < 45) ribbon(B.yel, [[x0 + nx * 3.4, z0 + nz * 3.4], [x1 + nx * 3.4, z1 + nz * 3.4]], 0.2, 0.075, 1);
    }
  }
  // ---------------- site trees: the OSM tree nodes within 28 m of the hall (photos: a lime by the SE face, a small tree at the entrance stair, street trees along 3rd St) ----------------
  const treePts = data.trees.filter(([x, z]) => distPath(x, z, [...data.ring.map(([a, b]) => [a, b]), data.ring[0]]) < 28 && !data.paths.some((p) => p.kind === 'road' && distPath(x, z, p.points) < 3.2)).slice(0, 40);
  const trees = buildWalkTrees({ trees: treePts.map(([x, z]) => ({ x, z })) });
  const near3 = new Group(), far3 = new Group();
  for (const b of Object.values(B)) if (b.p.length) near3.add(b.mesh());
  for (const b of Object.values(F)) if (b.p.length) far3.add(b.mesh());
  const group = new Group(); group.name = 'elliott'; group.add(near3, far3); far3.visible = false;
  // near/far swap at FAR m from the building centre, driven by the render camera (hysteresis 10 m)
  const C = W(40, 30), pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, camera) => { const d = Math.hypot(camera.position.x - C[0], camera.position.z - C[1]), f = d > FAR + (far3.visible ? -10 : 0); far3.visible = f; near3.visible = !f; };
  trees.name = 'props'; tile.name = 'tile'; group.add(pump, trees); const tp2 = pump.onBeforeRender; pump.onBeforeRender = (r, sc, camera) => { tp2(r, sc, camera); trees.update(camera); };
  const tris = Object.values(B).reduce((s, b) => s + b.tris, 0), trisFar = Object.values(F).reduce((s, b) => s + b.tris, 0);
  const solids = [data.ring.map(([x, z]) => [x, z]), [W(20.2, -3.6), W(36.4, -3.6), W(36.4, 0), W(20.2, 0)], [W(10.2, 58.6), W(25.8, 58.6), W(25.8, 62.2), W(10.2, 62.2)], ...APSE]; // footprint, NW + SE portico podiums, apse portal landing/steps/jambs
  stats_trees = treePts.length;
  return { id: 'elliott', group, solids, stats: { tris, trisFar, trees: stats_trees }, update() {} };
}
