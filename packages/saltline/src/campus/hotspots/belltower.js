// Purdue Bell Tower (OSM way/301837711, 1995, Gene Hoppe / Class of 1948 gift), generated in code. build(G, zone) -> { id, group, solids, update, stats }.
// Self-contained (no G.mats): photo-matched near LOD + a < 1k-tri far LOD swapped at FAR m.
//
// Measurements (m above the plaza):
//   plan    — OSM way/301837711: square, sides 5.4 m, edges at 48.9 deg / -41.1 deg to campus +x; centre (0.0, 0.7) from the
//             Google 3D-tiles top-down height raster (data/google/topdown) and the OSM ring. The tower is NOT axis-aligned.
//   heights — ortho side renders of data/google/mall-area.glb (data/debug/side.py): base cornice 9.1, brick bands at 15.0,
//             21.0, 27.2, shaft cornice 33.4, clock-stage sill 37.3, belfry cornice 43.3, cap apex ~47.1 (finial too thin for
//             the mesh); OSM height 48.8 to the finial tip. Widths: shaft ~0.88 x OSM side, clock stage ~0.92 x shaft, belfry
//             posts flush with the clock stage, entablature & cap eave ~ shaft (photos + mesh profile).
//             Photo-match rounds (dd16 + Herzog 2016, ratios to the clock-stage height) moved the belfry up: clock stage
//             ends 37.3, belfry posts 37.55-41.3 + semicircular arches to 42.0, entablature 42.0-43.2 (Herzog shows a
//             chunky two-tier band), cap apex 47.15 (mesh), finial tip 48.8 (OSM).
//   details — Commons photos in reference/hifi/belltower/ (Herzog 2016, Delso 2016, Huw Williams, fall-day CC0 ...) and
//             Street View panoramas under the tower (data/raw/streetview/bell-tower): open limestone base with one round
//             arch per face on four rusticated piers standing on dark granite plinths, groin-vaulted passage, bronze
//             time-capsule plaque in the paving; red + dark-grey brick shaft with a deep vertical slot 0.8 m in from each
//             corner and four limestone bands (small limestone blocks where the slots meet the bands); limestone clock stage
//             with corner reveals, one white Roman-numeral dial per face (black spade hands), a rectangular panel and a
//             sloped hood under each dial; open belfry — square corner posts, a twin post in the middle of each face, two
//             round arches per face, a mid-height rail, terracotta-painted soffits — with the four 1890s Heavilon Hall bells
//             in a steel frame; architrave/frieze/cornice; maroon standing-seam metal pyramid with silver seams and hips;
//             silver finial.
import { CanvasTexture, CircleGeometry, Color, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, BoxGeometry, SRGBColorSpace, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Buf, fillPoly, std, tex } from './lib/common.js';

const C = [0.0, 0.7], ANG = (48.9 * Math.PI) / 180, CA = Math.cos(ANG), SA = Math.sin(ANG);
const FAR = 250;
// local (u, y, v) -> world [x, y, z]; u, v along the tower's faces
const W = (u, y, v) => [C[0] + u * CA - v * SA, y, C[1] + u * SA + v * CA];
const NRM = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// point on face k: s along the face (left -> right seen from outside), y up, d = distance out from the centre
const fp = (k, s, y, d) => { const [nu, nv] = NRM[k]; return [nu * d + nv * s, y, nv * d - nu * s]; };
const tng = (k) => { const [nu, nv] = NRM[k]; return [nv, 0, -nu]; };
const nrm = (k) => { const [nu, nv] = NRM[k]; return [nu, 0, nv]; };

// ---- heights (m) ----
const Y = {
  plinth: 1.35, spring: 4.55, baseTop: 8.7, baseCor: 9.2, bands: [14.9, 21.0, 27.1], bandH: 0.4, shaftTop: 33.0, corTop: 33.6,
  clockTop: 37.3, sill: 37.55, bSpring: 41.3, frieze: 42.0, archTop: 42.2, friezeTop: 42.75, eave: 43.2, apex: 47.15, tip: 48.8, dial: 36.25,
};
// ---- half-widths (m) ----
// round 3: re-measured. The Google top-down height raster puts the cap eave / cornice at +-2.38 m and the band ledges at
// +-2.3 m in the tower frame, so the shaft is ~4.4 m wide (OSM's 5.4 m square is too big); the photos (Herzog, dd16) give
// clock stage ~0.91 x shaft, belfry posts flush with it, dial ~1.75 m across, belfry posts 3.0 m tall + 1.3 m arch zone.
const H = { plinth: 2.36, base: 2.3, baseCor: 2.42, shaft: 2.2, band: 2.28, slotIn: 1.47, slotOut: 1.57, slotD: 0.13, cor: 2.5, clock: 2.0, sill: 2.14, bel: 1.95, belIn: 1.57, arch: 2.06, frieze: 2.01, cornice: 2.4, eave: 2.38 };

// quad from 4 local points (CCW seen from the visible side); optional wanted normal (local) flips the winding if needed
function Q(b, a, bb, c, d, uvs, want) {
  if (want) {
    const e1 = [bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) { [bb, d] = [d, bb]; if (uvs) uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]; }
  }
  b.q(W(...a), W(...bb), W(...c), W(...d), 1, 1, uvs);
}
function T(b, a, bb, c, ua, ub, uc) { b.tri(W(...a), W(...bb), W(...c), ua, ub, uc); }
// rectangle on face k at distance d, s0..s1, y0..y1; uv = metres * sc (v = absolute height so courses line up)
const rect = (b, k, s0, s1, y0, y1, d, sc = 1, out = 1) =>
  Q(b, fp(k, s0, y0, d), fp(k, s1, y0, d), fp(k, s1, y1, d), fp(k, s0, y1, d), [[s0 * sc, y0 * sc], [s1 * sc, y0 * sc], [s1 * sc, y1 * sc], [s0 * sc, y1 * sc]], out > 0 ? nrm(k) : nrm(k).map((x) => -x));
// wall perpendicular to face k at s, from depth d0 to d1 (d0 > d1), facing +t (dir 1) or -t (dir -1)
const side = (b, k, s, y0, y1, d0, d1, dir, sc = 1) =>
  Q(b, fp(k, s, y0, d0), fp(k, s, y0, d1), fp(k, s, y1, d1), fp(k, s, y1, d0), [[d0 * sc, y0 * sc], [d1 * sc, y0 * sc], [d1 * sc, y1 * sc], [d0 * sc, y1 * sc]], tng(k).map((x) => x * dir));
// 4 walls of a square of half-width h
const ring = (b, h, y0, y1, sc = 1) => { for (let k = 0; k < 4; k++) rect(b, k, -h, h, y0, y1, h, sc); };
// horizontal square annulus (ledge) between half-widths h0 (outer) and h1 (inner) at y, facing up (dir 1) or down
const ledge = (b, h0, h1, y, dir = 1, sc = 1) => {
  for (let k = 0; k < 4; k++) {
    const a = fp(k, -h0, y, h0), bb = fp(k, h0, y, h0), c = fp(k, h1, y, h1), d = fp(k, -h1, y, h1);
    Q(b, a, bb, c, d, [a, bb, c, d].map((p) => [p[0] * sc, p[2] * sc]), [0, dir, 0]);
  }
};
const slab = (b, h, y, dir, sc = 1) => { const a = [-h, y, -h], bb = [h, y, -h], c = [h, y, h], d = [-h, y, h]; Q(b, a, bb, c, d, [a, bb, c, d].map((p) => [p[0] * sc, p[2] * sc]), [0, dir, 0]); };
// moulded band: walls + top + soffit ledges
const band = (b, h, y0, y1, hin, sc = 1) => { ring(b, h, y0, y1, sc); ledge(b, h, hin, y1, 1, sc); ledge(b, h, hin, y0, -1, sc); };
// round arch through a wall on face k: centre s=c, radius r, spring y0, wall from d0 (outer) to d1 (inner), wall top yt.
// Emits the spandrel over the arch on the outer face (and inner face if inner) and the intrados.
function arch(b, intr, k, c, r, y0, yt, d0, d1, sc, inner = true, N = 12) {
  for (let i = 0; i < N; i++) {
    const t0 = Math.PI - (Math.PI * i) / N, t1 = Math.PI - (Math.PI * (i + 1)) / N;
    const s0 = c + r * Math.cos(t0), s1 = c + r * Math.cos(t1), h0 = y0 + r * Math.sin(t0), h1 = y0 + r * Math.sin(t1);
    for (const [d, dir] of inner ? [[d0, 1], [d1, -1]] : [[d0, 1]])
      Q(b, fp(k, s0, h0, d), fp(k, s1, h1, d), fp(k, s1, yt, d), fp(k, s0, yt, d), [[s0 * sc, h0 * sc], [s1 * sc, h1 * sc], [s1 * sc, yt * sc], [s0 * sc, yt * sc]], nrm(k).map((x) => x * dir));
    // intrados faces the arch centre
    const tm = (t0 + t1) / 2, [tu, , tv] = tng(k);
    const want = [-(Math.cos(tm) * tu), -Math.sin(tm), -(Math.cos(tm) * tv)];
    const L0 = i * 0.25, L1 = (i + 1) * 0.25;
    Q(intr, fp(k, s0, h0, d0), fp(k, s1, h1, d0), fp(k, s1, h1, d1), fp(k, s0, h0, d1), [[L0, d0 * sc], [L1, d0 * sc], [L1, d1 * sc], [L0, d1 * sc]], want);
  }
}

// ---------------- textures drawn in code: the clock dial ----------------
function dialTexture() {
  if (typeof document === 'undefined') return null;
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), c = S / 2;
  g.fillStyle = '#d9d7cf'; g.fillRect(0, 0, S, S); // limestone round the disc (outside the dial, masked by geometry anyway)
  // grey bezel ring, white dial, black chapter ring
  g.fillStyle = '#7d7f80'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  g.fillStyle = '#b9bbbb'; g.beginPath(); g.arc(c, c, c * 0.955, 0, 7); g.fill();
  g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(c, c, c * 0.915, 0, 7); g.fill();
  g.strokeStyle = '#1c1c1c'; g.lineWidth = 5; g.beginPath(); g.arc(c, c, c * 0.885, 0, 7); g.stroke(); g.beginPath(); g.arc(c, c, c * 0.83, 0, 7); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    g.fillStyle = '#1c1c1c'; g.beginPath(); g.arc(c + Math.sin(a) * c * 0.858, c - Math.cos(a) * c * 0.858, big ? 9 : 5, 0, 7); g.fill();
  }
  g.fillStyle = '#161616'; g.font = `bold ${S * 0.1}px "Times New Roman", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  R.forEach((t, i) => {
    const a = (i / 12) * Math.PI * 2; g.save(); g.translate(c + Math.sin(a) * c * 0.69, c - Math.cos(a) * c * 0.69); g.rotate(a); g.scale(0.82, 1.15); g.fillText(t, 0, 0); g.restore();
  });
  g.fillStyle = '#7d7f80'; g.beginPath(); g.arc(c, c, 14, 0, 7); g.fill();
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

function hedgeTexture() { // clipped boxwood: dense small leaves, 1.5 m tile
  if (typeof document === 'undefined') return null;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = '#2a3f1e'; g.fillRect(0, 0, S, S);
  let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5000; i++) { const l = 25 + r() * 45; g.fillStyle = `hsl(${85 + r() * 30},${35 + r() * 25}%,${l * 0.5}%)`; g.fillRect(r() * S, r() * S, 2 + r() * 3, 2 + r() * 3); }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = 1000; t.colorSpace = SRGBColorSpace; return t;
}
function bedTexture() { // begonias: dark leaves with pink / red / white flowers, 1.2 m tile
  if (typeof document === 'undefined') return null;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = '#243a1a'; g.fillRect(0, 0, S, S);
  let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1800; i++) { g.fillStyle = `hsl(${90 + r() * 30},40%,${14 + r() * 16}%)`; g.beginPath(); g.arc(r() * S, r() * S, 2 + r() * 4, 0, 7); g.fill(); }
  const fl = ['#e8487a', '#f06292', '#d81b60', '#f8bbd0', '#c62828', '#fafafa'];
  for (let i = 0; i < 900; i++) { g.fillStyle = fl[Math.floor(r() * fl.length)]; g.beginPath(); g.arc(r() * S, r() * S, 1.5 + r() * 2.5, 0, 7); g.fill(); }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = 1000; t.colorSpace = SRGBColorSpace; return t;
}

// bell profile (radius, height) for LatheGeometry, unit height, mouth radius ~0.5
const BELL = [[0.0, 1.0], [0.18, 1.0], [0.27, 0.97], [0.31, 0.9], [0.32, 0.78], [0.33, 0.62], [0.36, 0.45], [0.41, 0.3], [0.47, 0.16], [0.52, 0.06], [0.54, 0.0], [0.5, 0.0], [0.47, 0.06], [0.42, 0.15]].map(([r, h]) => new Vector2(r, h));

export async function build(G, zone) {
  const brickT = tex('hifi/belltower/brick.jpg'), brickN = tex('hifi/belltower/brick-n.jpg', { srgb: false });
  const M = {
    brick: std({ map: brickT, normalMap: brickN, normalScale: new Vector2(0.9, 0.9), roughness: 0.92 }),
    ashlar: std({ map: tex('hifi/belltower/ashlar.jpg'), color: new Color(1.16, 1.14, 1.08), // >1: the Herzog photos show near-white Indiana limestone
    roughness: 0.85 }),
    rust: std({ map: tex('hifi/belltower/ashlar-rust.jpg'), normalMap: tex('hifi/belltower/ashlar-rust-n.jpg', { srgb: false }), normalScale: new Vector2(1.2, 1.2), roughness: 0.85 }),
    stone: std({ map: tex('hifi/belltower/stone.jpg'), color: new Color(1.16, 1.14, 1.08), roughness: 0.85 }),
    granite: std({ color: 0x4a4e4c, roughness: 0.45, metalness: 0.05 }),
    soffit: std({ color: 0x7a4030, roughness: 0.95 }),
    dial: std({ map: dialTexture(), roughness: 0.6 }),
    black: std({ color: 0x141414, roughness: 0.45, metalness: 0.4 }),
    bronze: new MeshStandardMaterial({ color: 0x2c2722, roughness: 0.4, metalness: 0.8 }),
    steel: std({ color: 0x55585a, roughness: 0.6, metalness: 0.4 }),
    cap: std({ color: 0x3c0a16, roughness: 0.32, metalness: 0.4, envMapIntensity: 0.7 }),
    silver: std({ color: 0xd8dadc, roughness: 0.35, metalness: 0.6 }),
    pavers: std({ map: tex('hifi/belltower/pavers.jpg'), normalMap: tex('hifi/belltower/pavers-n.jpg', { srgb: false }), roughness: 0.95 }),
    plaque: std({ map: tex('hifi/belltower/plaque.jpg'), roughness: 0.4, metalness: 0.6 }),
    glass: std({ color: 0xf2ecd8, roughness: 0.2, emissive: 0x2a2416 }),
  };
  const B = Object.fromEntries(Object.keys(M).filter((k) => k !== 'bronze').map((k) => [k, new Buf(M[k])]));
  const F = Object.fromEntries(['brick', 'ashlar', 'stone', 'dial', 'cap', 'silver', 'soffit', 'granite'].map((k) => [k, new Buf(M[k])]));
  const sb = 1 / 1.6, sa = 1 / 2.4, ss = 1 / 2.4;

  // ================= base: open arcade on four corner piers =================
  const AO = 0.9; // half-width of each arch opening
  for (let k = 0; k < 4; k++) {
    for (const [s0, s1] of [[-H.base, -AO], [AO, H.base]]) {
      rect(B.granite, k, s0 * (H.plinth / H.base), s1 === -AO ? -AO : s1 * (H.plinth / H.base), 0, Y.plinth, H.plinth);
      rect(B.rust, k, s0, s1, Y.plinth, Y.baseTop, H.base, sa);
    }
    arch(B.rust, B.stone, k, 0, AO, Y.spring, Y.baseTop, H.base, AO, sa, false, 16);
    // pier sides inside the passage (granite at the foot)
    side(B.granite, k, -AO, 0, Y.plinth, H.plinth, AO, 1); side(B.granite, k, AO, 0, Y.plinth, H.plinth, AO, -1);
    side(B.rust, k, -AO, Y.plinth, Y.spring, H.base, AO, 1, sa); side(B.rust, k, AO, Y.plinth, Y.spring, H.base, AO, -1, sa);
    // plinth tops (granite projects 6 cm)
    for (const [s0, s1] of [[-H.plinth, -AO], [AO, H.plinth]]) Q(B.granite, fp(k, s0, Y.plinth, H.plinth), fp(k, s1, Y.plinth, H.plinth), fp(k, s1, Y.plinth, H.base), fp(k, s0, Y.plinth, H.base), null, [0, 1, 0]);
    // keystone
    const ky = Y.spring + AO;
    rect(B.stone, k, -0.18, 0.18, ky - 0.25, ky + 0.35, H.base + 0.05, ss); side(B.stone, k, -0.18, ky - 0.25, ky + 0.35, H.base + 0.05, H.base, -1); side(B.stone, k, 0.18, ky - 0.25, ky + 0.35, H.base + 0.05, H.base, 1);
    Q(B.stone, fp(k, -0.18, ky - 0.25, H.base + 0.05), fp(k, 0.18, ky - 0.25, H.base + 0.05), fp(k, 0.18, ky - 0.25, H.base), fp(k, -0.18, ky - 0.25, H.base), null, [0, -1, 0]);
    // impost band at the spring line
    for (const [s0, s1] of [[-H.base, -AO], [AO, H.base]]) { rect(B.stone, k, s0, s1, Y.spring - 0.22, Y.spring, H.base + 0.04, ss); Q(B.stone, fp(k, s0, Y.spring, H.base + 0.04), fp(k, s1, Y.spring, H.base + 0.04), fp(k, s1, Y.spring, H.base), fp(k, s0, Y.spring, H.base), null, [0, 1, 0]); }
  }
  // groin vault over the crossing
  {
    const n = 14, hy = (u, v) => Y.spring + Math.max(Math.sqrt(Math.max(0, AO * AO - v * v)), Math.sqrt(Math.max(0, AO * AO - u * u)));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const u0 = -AO + (2 * AO * i) / n, u1 = -AO + (2 * AO * (i + 1)) / n, v0 = -AO + (2 * AO * j) / n, v1 = -AO + (2 * AO * (j + 1)) / n;
      Q(B.stone, [u0, hy(u0, v0), v0], [u1, hy(u1, v0), v0], [u1, hy(u1, v1), v1], [u0, hy(u0, v1), v1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [0, -1, 0]);
    }
  }
  // base cornice
  band(B.stone, H.baseCor, Y.baseTop, Y.baseCor, H.base - 0.3, ss);
  ring(B.stone, H.base + 0.03, Y.baseTop - 0.18, Y.baseTop, ss);

  // ================= brick shaft with corner slots and limestone bands =================
  const segs = [[-H.shaft, -H.slotOut, 0], [-H.slotOut, -H.slotIn, H.slotD], [-H.slotIn, H.slotIn, 0], [H.slotIn, H.slotOut, H.slotD], [H.slotOut, H.shaft, 0]];
  const runs = [[Y.baseCor, Y.bands[0]], [Y.bands[0] + Y.bandH, Y.bands[1]], [Y.bands[1] + Y.bandH, Y.bands[2]], [Y.bands[2] + Y.bandH, Y.shaftTop]];
  for (const [y0, y1] of runs) for (let k = 0; k < 4; k++) {
    segs.forEach(([s0, s1, ins], i) => {
      rect(B.brick, k, s0, s1, y0, y1, H.shaft - ins, sb);
      if (i > 0 && segs[i - 1][2] !== ins) side(B.brick, k, s0, y0, y1, H.shaft - Math.min(ins, segs[i - 1][2]), H.shaft - Math.max(ins, segs[i - 1][2]), ins > segs[i - 1][2] ? 1 : -1, sb);
    });
    // limestone blocks closing the top of each slot under a band / the cornice
    for (const s of [-(H.slotIn + H.slotOut) / 2, (H.slotIn + H.slotOut) / 2]) {
      rect(B.stone, k, s - 0.17, s + 0.17, y1 - 0.32, y1, H.shaft + 0.02, ss);
      side(B.stone, k, s - 0.17, y1 - 0.32, y1, H.shaft + 0.02, H.shaft - H.slotD, -1); side(B.stone, k, s + 0.17, y1 - 0.32, y1, H.shaft + 0.02, H.shaft - H.slotD, 1);
      Q(B.stone, fp(k, s - 0.17, y1 - 0.32, H.shaft + 0.02), fp(k, s + 0.17, y1 - 0.32, H.shaft + 0.02), fp(k, s + 0.17, y1 - 0.32, H.shaft - H.slotD), fp(k, s - 0.17, y1 - 0.32, H.shaft - H.slotD), null, [0, -1, 0]);
    }
  }
  for (const y of Y.bands) band(B.stone, H.band, y, y + Y.bandH, H.shaft - 0.3, ss);
  // shaft cornice: three projecting steps
  band(B.stone, H.shaft + 0.08, Y.shaftTop, Y.shaftTop + 0.2, H.shaft - 0.3, ss);
  band(B.stone, H.cor - 0.08, Y.shaftTop + 0.2, Y.shaftTop + 0.42, H.shaft, ss);
  band(B.stone, H.cor, Y.shaftTop + 0.42, Y.corTop, H.clock, ss);

  // ================= clock stage =================
  const RV0 = H.clock - 0.3, RV1 = RV0 - 0.06; // corner reveals
  const cseg = [[-H.clock, -RV0, 0], [-RV0, -RV1, 0.04], [-RV1, RV1, 0], [RV1, RV0, 0.04], [RV0, H.clock, 0]];
  const DR = 0.93, dialD = H.clock + 0.035;
  const dialMesh = [];
  for (let k = 0; k < 4; k++) {
    cseg.forEach(([s0, s1, ins], i) => {
      if (i === 2) {
        // middle panel with the dial hole: rect above, below and side strips around the dial square, plus a fan to the circle
        rect(B.ashlar, k, s0, s1, Y.dial + DR, Y.clockTop, H.clock, sa);
        rect(B.ashlar, k, s0, s1, Y.corTop, Y.dial - DR, H.clock, sa);
        rect(B.ashlar, k, s0, -DR, Y.dial - DR, Y.dial + DR, H.clock, sa); rect(B.ashlar, k, DR, s1, Y.dial - DR, Y.dial + DR, H.clock, sa);
        const N = 32;
        for (let j = 0; j < N; j++) {
          const a0 = (j / N) * Math.PI * 2, a1 = ((j + 1) / N) * Math.PI * 2;
          const corner = (a) => { const cx = Math.cos(a), sy = Math.sin(a), m = Math.max(Math.abs(cx), Math.abs(sy)); return [(cx / m) * DR, (sy / m) * DR]; };
          const p0 = [Math.cos(a0) * DR, Math.sin(a0) * DR], p1 = [Math.cos(a1) * DR, Math.sin(a1) * DR], q0 = corner(a0), q1 = corner(a1);
          const P = (p) => fp(k, p[0], Y.dial + p[1], H.clock), U = (p) => [p[0] * sa, (Y.dial + p[1]) * sa];
          Q(B.ashlar, P(p0), P(q0), P(q1), P(p1), [U(p0), U(q0), U(q1), U(p1)], nrm(k));
          // dial disc (proud by 3.5 cm) + its rim
          const D0 = fp(k, p0[0], Y.dial + p0[1], dialD), D1 = fp(k, p1[0], Y.dial + p1[1], dialD), Dc = fp(k, 0, Y.dial, dialD);
          const uv = (p) => [0.5 + (p[0] / DR) * 0.5, 0.5 + (p[1] / DR) * 0.5];
          T(B.dial, Dc, D0, D1, [0.5, 0.5], uv(p0), uv(p1));
          Q(B.black, fp(k, p0[0], Y.dial + p0[1], H.clock), fp(k, p1[0], Y.dial + p1[1], H.clock), D1, D0, null, [Math.cos((a0 + a1) / 2) * tng(k)[0], Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2) * tng(k)[2]]);
          // F: 12-gon dial
          if (j % 3 === 0) { const a2 = ((j + 3) / N) * Math.PI * 2, p2 = [Math.cos(a2) * DR, Math.sin(a2) * DR]; T(F.dial, fp(k, 0, Y.dial, H.clock + 0.03), fp(k, p0[0], Y.dial + p0[1], H.clock + 0.03), fp(k, p2[0], Y.dial + p2[1], H.clock + 0.03), [0.5, 0.5], uv(p0), uv(p2)); }
        }
      } else rect(B.ashlar, k, s0, s1, Y.corTop, Y.clockTop, H.clock - ins, sa);
      if (i > 0 && cseg[i - 1][2] !== ins) side(B.ashlar, k, s0, Y.corTop, Y.clockTop, H.clock - Math.min(ins, cseg[i - 1][2]), H.clock - Math.max(ins, cseg[i - 1][2]), ins > cseg[i - 1][2] ? 1 : -1, sa);
    });
    // panel under the dial (recessed plate) and the sloped hood at the foot of the stage
    const py0 = Y.dial - DR - 0.85, py1 = py0 + 0.4, pw = 0.5;
    rect(B.stone, k, -pw, pw, py0, py1, H.clock - 0.03, ss);
    side(B.stone, k, -pw, py0, py1, H.clock, H.clock - 0.03, 1); side(B.stone, k, pw, py0, py1, H.clock, H.clock - 0.03, -1);
    Q(B.stone, fp(k, -pw, py1, H.clock), fp(k, pw, py1, H.clock), fp(k, pw, py1, H.clock - 0.03), fp(k, -pw, py1, H.clock - 0.03), null, [0, -1, 0]);
    Q(B.stone, fp(k, -pw, py0, H.clock), fp(k, pw, py0, H.clock), fp(k, pw, py0, H.clock - 0.03), fp(k, -pw, py0, H.clock - 0.03), null, [0, 1, 0]);
    const hw = 0.6, hy0 = Y.corTop + 0.1, hy1 = Y.corTop + 0.6, hd = H.clock + 0.32;
    rect(B.stone, k, -hw, hw, hy0, hy0 + 0.12, hd, ss);
    Q(B.stone, fp(k, -hw, hy0 + 0.12, hd), fp(k, hw, hy0 + 0.12, hd), fp(k, hw, hy1, H.clock), fp(k, -hw, hy1, H.clock), [[0, 0], [1.4, 0], [1.4, 0.5], [0, 0.5]], [nrm(k)[0], 1, nrm(k)[2]]);
    for (const [s, dir] of [[-hw, -1], [hw, 1]]) {
      const a = fp(k, s, hy0, hd), b = fp(k, s, hy0 + 0.12, hd), c = fp(k, s, hy1, H.clock), d = fp(k, s, hy0, H.clock);
      Q(B.stone, d, a, b, c, null, tng(k).map((x) => x * dir));
    }
    Q(B.stone, fp(k, -hw, hy0, H.clock), fp(k, hw, hy0, H.clock), fp(k, hw, hy0, hd), fp(k, -hw, hy0, hd), null, [0, -1, 0]);
  }
  ledge(B.ashlar, H.clock, 0, Y.corTop, -1);
  // clock-stage sill
  band(B.stone, H.sill, Y.clockTop, Y.sill, H.belIn, ss);

  // ================= belfry =================
  // Photos (Herzog 2016, Huw Williams): very open — slender square corner posts, a twin post in the middle of each face,
  // small round arches only at the top, and a pair of horizontal beams at ~58 % height that run straight through the
  // posts and project ~0.3 m past every corner; the bells hang from steel yokes on the inner beams.
  const TW0 = 0.1, TW1 = 0.36, AR = (H.belIn - TW1) / 2, AC = (H.belIn + TW1) / 2;
  // box in face-k coordinates: s0..s1 along the face, y0..y1, d1 (inner) .. d0 (outer)
  const lbox = (b, k, s0, s1, y0, y1, d0, d1, sc = ss) => {
    rect(b, k, s0, s1, y0, y1, d0, sc); rect(b, k, s0, s1, y0, y1, d1, sc, -1);
    side(b, k, s0, y0, y1, d0, d1, -1, sc); side(b, k, s1, y0, y1, d0, d1, 1, sc);
    Q(b, fp(k, s0, y1, d0), fp(k, s1, y1, d0), fp(k, s1, y1, d1), fp(k, s0, y1, d1), null, [0, 1, 0]);
    Q(b, fp(k, s0, y0, d0), fp(k, s1, y0, d0), fp(k, s1, y0, d1), fp(k, s0, y0, d1), null, [0, -1, 0]);
  };
  // two beam levels (Herzog): faces 0/2 at 39.75, faces 1/3 + the inner bell beams at 39.1 — they cross without meeting
  const BYa = [40.3, 40.55], BYb = [39.75, 40.0], BJ = 0.3; // round 4: dd16 puts them ~2.5-2.9 m above the sill
  for (let k = 0; k < 4; k++) {
    // corner posts (full height, outer face) — each corner square's two outer faces come from its two faces
    rect(B.stone, k, -H.bel, -H.belIn, Y.sill, Y.frieze, H.bel, ss); rect(B.stone, k, H.belIn, H.bel, Y.sill, Y.frieze, H.bel, ss);
    side(B.stone, k, -H.belIn, Y.sill, Y.bSpring, H.bel, H.belIn, 1, ss); side(B.stone, k, H.belIn, Y.sill, Y.bSpring, H.bel, H.belIn, -1, ss);
    // corner post bases (small plinth blocks)
    for (const s0 of [-H.bel - 0.04, H.belIn - 0.04]) lbox(B.stone, k, s0, s0 + (H.bel - H.belIn) + 0.08, Y.sill, Y.sill + 0.22, H.bel + 0.04, H.bel - 0.2);
    // twin middle posts
    for (const sg of [-1, 1]) {
      const a = sg * TW0, b = sg * TW1, s0 = Math.min(a, b), s1 = Math.max(a, b);
      rect(B.stone, k, s0, s1, Y.sill, Y.bSpring, H.bel, ss); rect(B.stone, k, s0, s1, Y.sill, Y.bSpring, H.belIn, ss, -1);
      side(B.stone, k, s0, Y.sill, Y.bSpring, H.bel, H.belIn, -1, ss); side(B.stone, k, s1, Y.sill, Y.bSpring, H.bel, H.belIn, 1, ss);
      lbox(B.stone, k, s0 - 0.04, s1 + 0.04, Y.sill, Y.sill + 0.22, H.bel + 0.04, H.belIn - 0.04);
    }
    // wall over the twin posts and between them
    rect(B.stone, k, -TW1, TW1, Y.bSpring, Y.frieze, H.bel, ss); rect(B.stone, k, -TW1, TW1, Y.bSpring, Y.frieze, H.belIn, ss, -1);
    Q(B.stone, fp(k, -TW0, Y.bSpring, H.bel), fp(k, TW0, Y.bSpring, H.bel), fp(k, TW0, Y.bSpring, H.belIn), fp(k, -TW0, Y.bSpring, H.belIn), null, [0, -1, 0]);
    // impost blocks at the arch springing
    for (const [s0, s1] of [[-H.bel, -H.belIn], [-TW1, -TW0], [TW0, TW1], [H.belIn, H.bel]]) lbox(B.stone, k, s0 - 0.03, s1 + 0.03, Y.bSpring - 0.14, Y.bSpring, H.bel + 0.03, H.belIn - 0.03);
    // two arches per face
    for (const sg of [-1, 1]) arch(B.stone, B.soffit, k, sg * AC, AR, Y.bSpring, Y.frieze, H.bel, H.belIn, ss, true, 10);
    // horizontal beam through the posts, projecting past both corners
    const [by0, by1] = k % 2 ? BYb : BYa; lbox(B.stone, k, -H.bel - BJ, H.bel + BJ, by0, by1, H.bel - 0.07, H.belIn + 0.07);
  }
  // belfry floor and soffit ceiling (terracotta-painted, as seen through the arches)
  slab(B.stone, H.belIn, Y.sill + 0.001, 1, ss);
  slab(B.soffit, H.belIn, Y.frieze - 0.02, -1, 1);
  // entablature: architrave, frieze, cornice
  band(B.stone, H.arch, Y.frieze, Y.archTop, H.bel - 0.2, ss);
  ring(B.stone, H.frieze, Y.archTop, Y.friezeTop, ss);
  band(B.stone, H.cornice - 0.1, Y.friezeTop, Y.friezeTop + 0.18, H.frieze, ss);
  band(B.stone, H.cornice, Y.friezeTop + 0.18, Y.eave, H.eave - 0.2, ss);
  // inner bell beams (painted like the stone) spanning the belfry at the same height, + thin steel yokes for the bells
  const steelBox = (u0, u1, y0, y1, v0, v1, b = B.steel) => { const P = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (let i = 0; i < 4; i++) { const [a0, c0] = P[i], [a1, c1] = P[(i + 1) % 4]; const mu = (a0 + a1) / 2 - (u0 + u1) / 2, mv = (c0 + c1) / 2 - (v0 + v1) / 2; Q(b, [a0, y0, c0], [a1, y0, c1], [a1, y1, c1], [a0, y1, c0], null, [mu, 0, mv]); }
    Q(b, [u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1], null, [0, 1, 0]); Q(b, [u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1], null, [0, -1, 0]); };
  for (const v of [-0.55, 0.55]) steelBox(-H.belIn, H.belIn, BYb[0] + 0.02, BYb[1] - 0.02, v - 0.1, v + 0.1, B.stone);
  // the four Heavilon bells (largest ~1.2 m across) hung under the beams, with yokes
  const bells = [];
  for (const [u, v, dia] of [[-0.58, -0.55, 1.05], [0.62, -0.55, 0.9], [-0.62, 0.55, 0.8], [0.58, 0.55, 0.7]]) {
    const h = dia * 0.92, g = new LatheGeometry(BELL, 24); g.scale(dia, h, dia);
    const top = 39.15 - (1.05 - dia) * 0.3, [x, , z] = W(u, 0, v); // round 4: bells hang ~0.6 m under the beams (Herzog)
    g.translate(x, top - h, z); bells.push(g);
    steelBox(u - dia * 0.32, u + dia * 0.32, top - 0.02, top + 0.14, v - 0.08, v + 0.08); // headstock
    for (const sg of [-1, 1]) steelBox(u + sg * dia * 0.28 - 0.03, u + sg * dia * 0.28 + 0.03, top + 0.1, BYb[0] + 0.02, v - 0.04, v + 0.04); // hangers
    const clap = new CylinderGeometry(0.04, 0.06, h * 0.75, 6); clap.translate(x, top - h * 0.45, z); bells.push(clap.toNonIndexed());
  }
  bells.forEach((g, i) => { if (g.index) bells[i] = g.toNonIndexed(); });
  const bellMesh = new Mesh(mergeGeometries(bells.map((g) => { g.deleteAttribute('uv'); return g; })), M.bronze); bellMesh.castShadow = true;

  // ================= cap: maroon standing-seam pyramid, silver seams + hips, finial =================
  ring(B.silver, H.eave + 0.02, Y.eave, Y.eave + 0.12, 1);
  const ap = [0, Y.apex, 0], e0 = Y.eave + 0.12;
  for (let k = 0; k < 4; k++) {
    const a = fp(k, -H.eave, e0, H.eave), b = fp(k, H.eave, e0, H.eave);
    T(B.cap, a, b, ap, [0, 0], [1, 0], [0.5, 1]);
    T(F.cap, a, b, ap, [0, 0], [1, 0], [0.5, 1]);
    // 7 standing seams per face: thin raised ridges converging on the apex
    const L = Math.hypot(H.eave, Y.apex - e0), nn = [nrm(k)[0] * (Y.apex - e0) / L, H.eave / L, nrm(k)[2] * (Y.apex - e0) / L];
    for (let i = 1; i <= 7; i++) {
      const s = -H.eave + (2 * H.eave * i) / 8, w = 0.045, lift = 0.05;
      const p0 = fp(k, s, e0, H.eave), off = (p, f) => [p[0] * (1 - f), p[1] + (Y.apex - p[1]) * f, p[2] * (1 - f)];
      const top0 = [p0[0] + nn[0] * lift, p0[1] + nn[1] * lift, p0[2] + nn[2] * lift], t = tng(k);
      const l0 = [p0[0] - t[0] * w, p0[1], p0[2] - t[2] * w], r0 = [p0[0] + t[0] * w, p0[1], p0[2] + t[2] * w];
      const end = off(top0, 0.94);
      T(B.silver, l0, top0, end, [0, 0], [1, 0], [1, 1]); T(B.silver, top0, r0, end, [0, 0], [1, 0], [1, 1]);
    }
    // hip rib (corner)
    const c0 = fp(k, H.eave + 0.03, e0, H.eave + 0.03), t = tng(k), n0 = nrm(k), w = 0.07;
    const l = [c0[0] - t[0] * w, c0[1] + 0.02, c0[2] - t[2] * w], r = [c0[0] - n0[0] * w, c0[1] + 0.02, c0[2] - n0[2] * w], top = [c0[0] * 0.98 + 0, c0[1] + 0.09, c0[2] * 0.98];
    T(B.silver, l, top, [0, Y.apex + 0.08, 0], [0, 0], [1, 0], [1, 1]); T(B.silver, top, r, [0, Y.apex + 0.08, 0], [0, 0], [1, 0], [1, 1]);
  }
  ledge(B.silver, H.eave + 0.02, 0, Y.eave, -1);
  // finial: collar, ball, needle
  const fin = [];
  { const prof = [[0.0, 0], [0.2, 0], [0.2, 0.18], [0.13, 0.26], [0.1, 0.4], [0.14, 0.48], [0.155, 0.58], [0.14, 0.68], [0.08, 0.76], [0.05, 0.8], [0.045, 1.2], [0.03, 1.55], [0.008, Y.tip - Y.apex]].map(([r, h]) => new Vector2(r, h));
    const g = new LatheGeometry(prof, 12); g.translate(...W(0, Y.apex - 0.05, 0)); fin.push(g); }
  const finMesh = new Mesh(fin[0], M.silver); finMesh.castShadow = true;

  // ================= plaza: tumbled pavers, limestone curb, plaque, lamps, benches =================
  // The tower stands at the west edge of the WALC plaza (Apple Maps walc-w): flush grey tumbled cobbles under and round it
  // (Street View under the arch), a N-S planting strip on the west with clipped hedges and pink begonias (Street View night
  // frames), a tall dark square light/speaker post by the base.
  const circ = (r, n = 64) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]; });
  const PS = 6.5; fillPoly(B.pavers, [[-PS, -PS], [PS, -PS], [PS, PS], [-PS, PS]].map(([u, v]) => { const w = W(u, 0, v); return [w[0], w[2]]; }), 0.03, 1 / 2.4);
  const hedgeM = std({ map: hedgeTexture(), roughness: 0.95 }), bedM = std({ map: bedTexture(), roughness: 0.95 });
  B.hedge = new Buf(hedgeM); B.bed = new Buf(bedM);
  const wbox = (b, x0, z0, x1, z1, y0, y1, sc = 1) => { // axis-aligned box (campus frame), sides + top
    b.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], sc, sc); b.q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], sc, sc);
    b.q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], sc, sc); b.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], sc, sc);
    b.q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], sc, sc);
  };
  const site = [];
  for (const [z0, z1] of [[-15, -2.2], [3.6, 16]]) { // planting strip west of the tower, opened where the walk crosses
    wbox(B.stone, -10.4, z0, -6.4, z1, 0, 0.15, 1 / 2.4);
    wbox(B.hedge, -10.2, z0 + 0.2, -8.9, z1 - 0.2, 0.15, 0.95, 1 / 1.5);
    wbox(B.bed, -8.9, z0 + 0.2, -6.6, z1 - 0.2, 0.15, 0.3, 1 / 1.2);
    site.push([[-10.4, z0], [-6.4, z0], [-6.4, z1], [-10.4, z1]]);
  }
  // tall dark square post (light / speaker) by the north-west corner of the base
  { const [px, , pz] = W(-3.4, 0, 3.4); wbox(B.black, px - 0.15, pz - 0.15, px + 0.15, pz + 0.15, 0, 4.2); wbox(B.black, px - 0.22, pz - 0.3, px + 0.22, pz + 0.3, 3.7, 4.4);
    site.push([[px - 0.2, pz - 0.2], [px + 0.2, pz - 0.2], [px + 0.2, pz + 0.2], [px - 0.2, pz + 0.2]]); }
  // bronze time-capsule plaque in the paving under the tower (dedicated 14 Oct 1995; "time capsule below to be opened in 2095")
  { const n = 40, r = 0.78, y = 0.045; for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    // texture "up" (top of the text) faces the tower's -v side
    const P = (a) => { const lu = Math.cos(a) * r, lv = Math.sin(a) * r; return W(lu, y, lv); }, U = (a) => [0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5];
    B.plaque.tri(W(0, y, 0), P(a1), P(a0), [0.5, 0.5], U(a1), U(a0));
  } }
  // Purdue black cast-iron lamp posts with lantern heads (four, on the diagonals) and limestone block benches
  const solids = [...site];
  const lampG = [];
  { const prof = [[0.0, 0], [0.2, 0], [0.2, 0.35], [0.14, 0.45], [0.1, 0.6], [0.075, 0.9], [0.06, 3.2], [0.085, 3.3], [0.085, 3.38], [0.06, 3.42]].map(([r, h]) => new Vector2(r, h));
    for (let i = 0; i < 4; i++) {
      const a = ANG + Math.PI / 4 + (i * Math.PI) / 2, x = C[0] + Math.cos(a) * 6.6, z = C[1] + Math.sin(a) * 6.6;
      const post = new LatheGeometry(prof, 10); post.translate(x, 0, z); lampG.push(post.toNonIndexed());
      const capG = new CylinderGeometry(0.06, 0.26, 0.22, 8); capG.translate(x, 4.05, z); lampG.push(capG.toNonIndexed());
      const fin2 = new CylinderGeometry(0.0, 0.05, 0.25, 6); fin2.translate(x, 4.28, z); lampG.push(fin2.toNonIndexed());
      const base2 = new CylinderGeometry(0.17, 0.12, 0.1, 8); base2.translate(x, 3.45, z); lampG.push(base2.toNonIndexed());
      const gl = new CylinderGeometry(0.2, 0.13, 0.5, 8); gl.translate(x, 3.72, z); const glm = gl.toNonIndexed(); glm.userData.glass = true; lampG.push(glm);
      solids.push(circ(0.25, 8).map(([px, pz]) => [px - C[0] + x, pz - C[1] + z]));
    }
    // benches: plain Indiana-limestone blocks, tangent to the plaza ring, between the lamps
    for (let i = 0; i < 4; i++) {
      const a = ANG + (i * Math.PI) / 2 + 0.32, r = 5.4, cx = C[0] + Math.cos(a) * r, cz = C[1] + Math.sin(a) * r;
      const tx = -Math.sin(a), tz = Math.cos(a), nx = Math.cos(a), nz = Math.sin(a), L = 0.95, Dp = 0.26, hh = 0.46;
      const pts = [[-L, -Dp], [L, -Dp], [L, Dp], [-L, Dp]].map(([l, d]) => [cx + tx * l + nx * d, cz + tz * l + nz * d]);
      for (let j = 0; j < 4; j++) { const [x0, z0] = pts[j], [x1, z1] = pts[(j + 1) % 4]; B.stone.q([x0, 0, z0], [x1, 0, z1], [x1, hh, z1], [x0, hh, z0]); }
      B.stone.q([pts[0][0], hh, pts[0][1]], [pts[3][0], hh, pts[3][1]], [pts[2][0], hh, pts[2][1]], [pts[1][0], hh, pts[1][1]]);
      solids.push(pts);
    }
  }
  const lampMesh = new Mesh(mergeGeometries(lampG.filter((g) => !g.userData.glass).map((g) => { g.deleteAttribute('uv'); return g; })), M.black);
  const glassMesh = new Mesh(mergeGeometries(lampG.filter((g) => g.userData.glass).map((g) => { g.deleteAttribute('uv'); return g; })), M.glass);
  lampMesh.castShadow = true;

  // ================= clock hands (rewritten each minute) =================
  const handBuf = () => {
    const b = new Buf(M.black), now = new Date(), mi = now.getMinutes() + now.getSeconds() / 60, hr = (now.getHours() % 12) + mi / 60;
    for (let k = 0; k < 4; k++) {
      for (const [ang, len, w, d] of [[(hr / 12) * Math.PI * 2, 0.52, 0.055, H.clock + 0.06], [(mi / 60) * Math.PI * 2, 0.8, 0.04, H.clock + 0.075]]) {
        const sx = Math.sin(ang), sy = Math.cos(ang), px = -sy, py = sx; // along / across the hand on the dial plane (s, y)
        const P = (al, ac) => fp(k, sx * al + px * ac, Y.dial + sy * al + py * ac, d);
        // shaft + spade tip + counterweight
        Q(b, P(-0.14, -w / 2), P(-0.14, w / 2), P(len * 0.78, w / 2), P(len * 0.78, -w / 2), null, nrm(k));
        Q(b, P(len * 0.72, 0), P(len * 0.82, w * 1.5), P(len, 0), P(len * 0.82, -w * 1.5), null, nrm(k));
      }
      // hub
      for (let j = 0; j < 8; j++) { const a0 = (j / 8) * Math.PI * 2, a1 = ((j + 1) / 8) * Math.PI * 2; T(b, fp(k, 0, Y.dial, H.clock + 0.085), fp(k, Math.cos(a0) * 0.06, Y.dial + Math.sin(a0) * 0.06, H.clock + 0.085), fp(k, Math.cos(a1) * 0.06, Y.dial + Math.sin(a1) * 0.06, H.clock + 0.085), [0, 0], [0, 0], [0, 0]); }
    }
    return b;
  };
  const hands = handBuf().mesh(); hands.castShadow = false;
  let lastMin = -1;
  const updateHands = () => {
    const m = new Date().getMinutes(); if (m === lastMin) return; lastMin = m;
    const b = handBuf(), g = hands.geometry; g.attributes.position.array.set(b.p); g.attributes.normal.array.set(b.n); g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; g.computeBoundingSphere();
  };

  // ================= far LOD: closed prisms =================
  const fbox = (b, h, y0, y1, sc, top = true) => { ring(b, h, y0, y1, sc); if (top) slab(b, h, y1, 1, sc); };
  fbox(F.granite, H.plinth, 0, Y.plinth, 1, false);
  fbox(F.ashlar, H.base, Y.plinth, Y.baseTop, sa, false);
  fbox(F.stone, H.baseCor, Y.baseTop, Y.baseCor, ss);
  fbox(F.brick, H.shaft, Y.baseCor, Y.shaftTop, sb, false);
  for (const y of Y.bands) fbox(F.stone, H.band, y, y + Y.bandH, ss, false);
  fbox(F.stone, H.cor, Y.shaftTop, Y.corTop, ss);
  fbox(F.ashlar, H.clock, Y.corTop, Y.clockTop, sa, false);
  fbox(F.stone, H.sill, Y.clockTop, Y.sill, ss);
  fbox(F.soffit, H.belIn - 0.05, Y.sill, Y.frieze, 1, false);
  for (const [u, v] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const u0 = Math.min(u * H.belIn, u * H.bel), u1 = Math.max(u * H.belIn, u * H.bel), v0 = Math.min(v * H.belIn, v * H.bel), v1 = Math.max(v * H.belIn, v * H.bel);
    for (const [a, b, c, d, n] of [[[u0, 0, v1], [u1, 0, v1], [u1, 1, v1], [u0, 1, v1], [0, 0, 1]], [[u1, 0, v0], [u0, 0, v0], [u0, 1, v0], [u1, 1, v0], [0, 0, -1]], [[u1, 0, v1], [u1, 0, v0], [u1, 1, v0], [u1, 1, v1], [1, 0, 0]], [[u0, 0, v0], [u0, 0, v1], [u0, 1, v1], [u0, 1, v0], [-1, 0, 0]]])
      Q(F.stone, ...[a, b, c, d].map((p) => [p[0], p[1] ? Y.frieze : Y.sill, p[2]]), null, n);
  }
  for (let k = 0; k < 4; k++) rect(F.stone, k, -TW1, TW1, Y.sill, Y.frieze, H.bel - 0.2, ss);
  fbox(F.stone, H.cornice, Y.frieze, Y.eave, ss, false); slab(F.stone, H.cornice, Y.eave, 1, ss);
  { const g = new CylinderGeometry(0.01, 0.15, Y.tip - Y.apex, 6).toNonIndexed(); const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const v = [0, 1, 2].map((j) => [p.getX(i + j), p.getY(i + j) + (Y.apex + Y.tip) / 2, p.getZ(i + j)]); F.silver.tri(...v.map((q) => W(q[0], q[1], q[2])), [0, 0], [1, 0], [0, 1]); } }

  // ================= assemble =================
  const near3 = new Group(), far3 = new Group();
  for (const b of Object.values(B)) if (b.p.length) near3.add(b.mesh());
  near3.add(bellMesh, finMesh, lampMesh, glassMesh);
  for (const b of Object.values(F)) if (b.p.length) far3.add(b.mesh());
  // the plaza ground & lamps stay in the far set too (cheap), so the swap does not pop the paving
  const group = new Group(); group.name = 'belltower'; group.add(near3, far3); far3.visible = false;
  const forceFar = typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, camera) => { const d = Math.hypot(camera.position.x - C[0], camera.position.z - C[1]), f = forceFar || d > FAR + (far3.visible ? -15 : 0); far3.visible = f; near3.visible = !f; };
  group.add(pump);
  near3.updateMatrixWorld(true);
  // solids: the four corner piers (the arcade under the tower is walkable), lamps, benches
  for (const [su, sv] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const u0 = Math.min(su * AO, su * H.plinth), u1 = Math.max(su * AO, su * H.plinth), v0 = Math.min(sv * AO, sv * H.plinth), v1 = Math.max(sv * AO, sv * H.plinth);
    solids.push([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const w = W(u, 0, v); return [w[0], w[2]]; }));
  }
  const tris = Object.values(B).reduce((s, b) => s + b.tris, 0) + bellMesh.geometry.attributes.position.count / 3 + finMesh.geometry.index.count / 3 + lampMesh.geometry.attributes.position.count / 3 + glassMesh.geometry.attributes.position.count / 3 + hands.geometry.attributes.position.count / 3;
  const trisFar = Object.values(F).reduce((s, b) => s + b.tris, 0);
  near3.add(hands);
  return {
    id: 'belltower', group, solids,
    stats: { tris: Math.round(tris), trisFar, drawsNear: near3.children.length, drawsFar: far3.children.length },
    update() { updateHands(); },
  };
}
