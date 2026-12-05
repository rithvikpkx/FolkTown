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
import { CanvasTexture, CircleGeometry, Color, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, BoxGeometry, PointLight, SRGBColorSpace, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Buf, fillPoly, std, tex } from './lib/common.js';

// ---- plan: OSM way/301837711 (data/zones/hifi-campus.json, campus frame x east / z south, m) ----
// The ring is a 5.4 m square whose edges run at 48.9 deg / -41.1 deg to campus +x, centred on (0.0, 0.7). The tower frame
// below: +u = (cos 48.9, sin 48.9) points SE, +v = (-sin, cos) points SW, so the four faces k = 0..3 (+u, +v, -u, -v) face
// SE, SW, NW and NE — never the cardinal axes. checkPlan() re-derives all of this from the OSM ring and throws if the
// constants drift (the loader then reports the module failed and keeps the OSM massing).
const OSM_RING = [[0.2, -3], [-3.9, 0.5], [-0.3, 4.6], [3.8, 1]];
const PLAN = { centre: [0.0, 0.7], angleDeg: 48.9, side: 5.4 };
const C = PLAN.centre, ANG = (PLAN.angleDeg * Math.PI) / 180, CA = Math.cos(ANG), SA = Math.sin(ANG);
const FAR = 250;
// local (u, y, v) -> world [x, y, z]; u, v along the tower's faces
const W = (u, y, v) => [C[0] + u * CA - v * SA, y, C[1] + u * SA + v * CA];
const Wd = (u, y, v) => [u * CA - v * SA, y, u * SA + v * CA]; // directions (no translation)
function checkPlan() {
  const n = OSM_RING.length, cx = OSM_RING.reduce((s, p) => s + p[0], 0) / n, cz = OSM_RING.reduce((s, p) => s + p[1], 0) / n;
  let ang = 0, side = 0;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = OSM_RING[i], [x1, z1] = OSM_RING[(i + 1) % n];
    ang += ((((Math.atan2(z1 - z0, x1 - x0) * 180) / Math.PI) % 90) + 90) % 90; side += Math.hypot(x1 - x0, z1 - z0);
  }
  ang /= n; side /= n;
  const ne = Wd(0, 0, -1), se = Wd(1, 0, 0); // face 3 / face 0 outward normals
  const ok = Math.abs(cx - C[0]) < 0.25 && Math.abs(cz - C[1]) < 0.25 && Math.abs(ang - PLAN.angleDeg) < 1.5 && Math.abs(side - PLAN.side) < 0.15 &&
    ne[0] > 0.5 && ne[2] < -0.5 && se[0] > 0.5 && se[2] > 0.5;
  if (!ok) throw new Error(`belltower plan check failed: OSM centre (${cx.toFixed(2)}, ${cz.toFixed(2)}), edges ${ang.toFixed(1)} deg, side ${side.toFixed(2)} m vs ${JSON.stringify(PLAN)}`);
  return { cx, cz, ang, side };
}
const NRM = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// point on face k: s along the face (left -> right seen from outside), y up, d = distance out from the centre
const fp = (k, s, y, d) => { const [nu, nv] = NRM[k]; return [nu * d + nv * s, y, nv * d - nu * s]; };
const tng = (k) => { const [nu, nv] = NRM[k]; return [nv, 0, -nu]; };
const nrm = (k) => { const [nu, nv] = NRM[k]; return [nu, 0, nv]; };

// ---- heights (m) ----
const Y = {
  // v2 base (style sheet + 07-base-arcade-night-piers): granite plinths 0-1.1, arch springing 4.6 / crown 5.8 (2.4 m wide),
  // rusticated limestone to 8.45, stepped cornice to 9.1
  plinth: 1.1, spring: 4.6, baseTop: 8.45, baseCor: 9.1, bands: [14.9, 21.0, 27.1], bandH: 0.4, shaftTop: 33.0, corTop: 33.6,
  clockTop: 37.3, sill: 37.55, bSpring: 41.3, frieze: 42.0, archTop: 42.2, friezeTop: 42.75, eave: 43.2, apex: 47.15, tip: 48.8, dial: 36.25,
};
// ---- half-widths (m) ----
// round 3: re-measured. The Google top-down height raster puts the cap eave / cornice at +-2.38 m and the band ledges at
// +-2.3 m in the tower frame, so the shaft is ~4.4 m wide (OSM's 5.4 m square is too big); the photos (Herzog, dd16) give
// clock stage ~0.91 x shaft, belfry posts flush with it, dial ~1.75 m across, belfry posts 3.0 m tall + 1.3 m arch zone.
// The limestone base is 4.6 m across (+-2.3) on the raster; OSM's 5.4 m ring is kept as the massing footprint only.
const H = { plinth: 2.38, base: 2.3, baseCor: 2.49, shaft: 2.2, band: 2.28, slotIn: 1.47, slotOut: 1.57, slotD: 0.13, cor: 2.5, clock: 2.0, sill: 2.14, bel: 1.95, belIn: 1.57, arch: 2.06, frieze: 2.01, cornice: 2.4, eave: 2.38 };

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

// walls of the local rectangle r = [u0, u1, v0, v1] swept up a profile [[y, e], ...] (e = outward offset, m). Every profile
// segment becomes 4 quads mitred at the corners, so plinth chamfers, ledges, impost mouldings and V-groove rustication
// joints all close on their own. Normal = outward normal of the profile segment. su: texture u per metre, vy(y) -> v.
const SIDE = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function sweep(b, r, prof, { su = 1 / 2.4, vy = (y) => y / 2.4 } = {}) {
  const [u0, u1, v0, v1] = r;
  const cor = (e) => [[u1 + e, v0 - e], [u1 + e, v1 + e], [u0 - e, v1 + e], [u0 - e, v0 - e]];
  for (let i = 0; i + 1 < prof.length; i++) {
    const [ya, ea] = prof[i], [yb, eb] = prof[i + 1], dy = yb - ya, de = eb - ea;
    if (Math.abs(dy) < 1e-6 && Math.abs(de) < 1e-6) continue;
    const A = cor(ea), Bq = cor(eb), flat = Math.abs(dy) < 1e-6;
    for (let s = 0; s < 4; s++) {
      const [nu, nv] = SIDE[s], a0 = A[s], a1 = A[(s + 1) % 4], b0 = Bq[s], b1 = Bq[(s + 1) % 4];
      const t = (p) => -p[0] * nv + p[1] * nu; // metres along the side
      const uv = flat ? [a0, a1, b1, b0].map((p) => [p[0] * su, p[1] * su]) : [[t(a0) * su, vy(ya)], [t(a1) * su, vy(ya)], [t(b1) * su, vy(yb)], [t(b0) * su, vy(yb)]];
      Q(b, [a0[0], ya, a0[1]], [a1[0], ya, a1[1]], [b1[0], yb, b1[1]], [b0[0], yb, b0[1]], uv, [nu * dy, -de, nv * dy]);
    }
  }
}
// quad with per-vertex (smooth) normals, local points P[4] / normals N[4] / uvs U[4]; winding follows N[0]
function quadN(b, P, N, U) {
  const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const idx = n[0] * N[0][0] + n[1] * N[0][1] + n[2] * N[0][2] < 0 ? [0, 3, 2, 1] : [0, 1, 2, 3];
  for (const tri of [[idx[0], idx[1], idx[2]], [idx[0], idx[2], idx[3]]]) {
    for (const i of tri) { const w = W(...P[i]), d = Wd(...N[i]), l = Math.hypot(...d) || 1; b.p.push(w[0], w[1], w[2]); b.n.push(d[0] / l, d[1] / l, d[2] / l); b.uv.push(U[i][0], U[i][1]); }
    b.tris++;
  }
}

// Honed dark-grey granite (pier plinths), round 6 (coordinator: "pure black, make it dark grey granite ~#3a3a3c with
// texture and roughness variation"). 1 m wide x 1.2 m tall tile (the plinth is 1.1 m, v = y / 1.2, canvas bottom = ground):
// mid-grey ground with soft cloudy mottling, black biotite, grey quartz and white feldspar crystals, a faint splash-grime
// darkening over the bottom 25 cm and a slightly paler, more weathered chamfered cap. The albedo is lighter than the
// target so the mostly shaded vertical faces still read dark grey, not black.
function graniteTexture() {
  if (typeof document === 'undefined') return null;
  const W = 512, Hh = 614, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d');
  g.fillStyle = '#6c6e71'; g.fillRect(0, 0, W, Hh);
  let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 140; i++) { // cloudy mottling (wraps horizontally)
    const v = 80 + r() * 60 | 0, x = r() * W, y = r() * Hh, rr = 20 + r() * 70;
    for (const ox of [-W, 0, W]) { const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, rr); gr.addColorStop(0, `rgba(${v},${v + 1},${v + 3},0.35)`); gr.addColorStop(1, `rgba(${v},${v + 1},${v + 3},0)`); g.fillStyle = gr; g.fillRect(x + ox - rr, y - rr, rr * 2, rr * 2); }
  }
  for (let i = 0; i < 16000; i++) { // crystals
    const l = r(); g.fillStyle = l < 0.45 ? `rgba(28,29,31,${0.5 + r() * 0.5})` : l < 0.88 ? `rgba(${110 + r() * 50},${112 + r() * 50},${116 + r() * 50},0.75)` : `rgba(${205 + r() * 30},${202 + r() * 30},${196 + r() * 30},0.85)`;
    g.fillRect(r() * W, r() * Hh, 1 + r() * 4, 1 + r() * 3);
  }
  const grime = g.createLinearGradient(0, Hh, 0, Hh - 0.3 * Hh / 1.2); grime.addColorStop(0, 'rgba(40,36,30,0.45)'); grime.addColorStop(1, 'rgba(40,36,30,0)');
  g.fillStyle = grime; g.fillRect(0, 0, W, Hh);
  const capY = Hh - (1.1 - 0.14) / 1.2 * Hh; g.fillStyle = 'rgba(190,190,186,0.12)'; g.fillRect(0, 0, W, capY); // weathered cap
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = 1000; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

function graniteRough() { // mottled roughness for the honed granite: polished patches (sheen) and duller weathered areas
  if (typeof document === 'undefined') return null;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = 'rgb(150,150,150)'; g.fillRect(0, 0, S, S);
  let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 320; i++) { const v = 70 + r() * 170 | 0, x = r() * S, y = r() * S, rr = 6 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${v},${v},${v},0.55)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = 1000; return t;
}
function graniteNormal() { // faint pitting and crystal relief so the honed faces are not dead flat under raking light
  if (typeof document === 'undefined') return null;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, S, S);
  let sd = 17; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, s = 1 + r() * 2.5, dx = (r() - 0.5) * 90 | 0, dy = (r() - 0.5) * 90 | 0; g.fillStyle = `rgb(${128 + dx},${128 + dy},245)`; g.fillRect(x, y, s, s); }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = 1000; return t;
}

// ---------------- textures drawn in code: the clock dial ----------------
function dialTexture() {
  if (typeof document === 'undefined') return null;
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), c = S / 2;
  g.fillStyle = '#d9d7cf'; g.fillRect(0, 0, S, S); // limestone round the disc (outside the dial, masked by geometry anyway)
  // grey bezel ring, white dial, black chapter ring
  // hero pass: full-res Herzog 2016 shows a thick dark-grey bezel straight onto the white dial
  g.fillStyle = '#3b3e41'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  g.fillStyle = '#5a5d60'; g.beginPath(); g.arc(c, c, c * 0.975, 0, 7); g.fill();
  g.fillStyle = '#3b3e41'; g.beginPath(); g.arc(c, c, c * 0.955, 0, 7); g.fill();
  g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(c, c, c * 0.925, 0, 7); g.fill();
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

function louvreTexture() { // bronze anodised horizontal-blade grille in a thin dark frame (Herzog 2016, under each dial)
  if (typeof document === 'undefined') return null;
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  g.fillStyle = '#5a4c38'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) {
    const y = (i / 16) * S, gr = g.createLinearGradient(0, y, 0, y + S / 16);
    gr.addColorStop(0, '#e6d8ae'); gr.addColorStop(0.55, '#cbb98c'); gr.addColorStop(1, '#6e604a');
    g.fillStyle = gr; g.fillRect(6, y + 1, S - 12, S / 16 - 2);
  }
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

const PLAQUE_PHI = (5 * Math.PI) / 4;
export async function build(G, zone) {
  checkPlan();
  // hero pass (dorms-sw, Dec 2026): brick-diaper.jpg is a 3.2 m tile rebuilt from the full-res Herzog photo — orange-red
  // and blue-black bricks with the dark ones gathering into the tower's large diamond (diaper) lattice
  const brickT = tex('hifi/belltower/brick-diaper.jpg'), brickN = tex('hifi/belltower/brick-diaper-n.jpg', { srgb: false });
  const M = {
    brick: std({ map: brickT, normalMap: brickN, normalScale: new Vector2(0.9, 0.9), color: new Color(1.22, 1.06, 0.98), roughness: 0.92 }),
    brickDk: std({ map: brickT, color: new Color(0.3, 0.28, 0.27), roughness: 0.95 }), // inside the deep corner slots
    joint: std({ color: 0xc9c0ae, roughness: 0.9 }), // flush sealant control joints in the brick
    ashlar: std({ map: tex('hifi/belltower/ashlar.jpg'), color: new Color(1.3, 1.28, 1.22), // >1: the Herzog photos show near-white Indiana limestone
    roughness: 0.85 }),
    // rusticated base: the joints are real V-grooves now, so each course samples the inside of one texture course
    rust: std({ map: tex('hifi/belltower/ashlar-rust.jpg'), normalMap: tex('hifi/belltower/ashlar-rust-n.jpg', { srgb: false }), normalScale: new Vector2(0.6, 0.6), color: new Color(1.22, 1.2, 1.14), roughness: 0.85 }),
    stone: std({ map: tex('hifi/belltower/stone.jpg'), color: new Color(1.3, 1.28, 1.22), roughness: 0.85 }),
    granite: std({ map: graniteTexture(), roughnessMap: graniteRough(), normalMap: graniteNormal(), normalScale: new Vector2(0.35, 0.35), color: new Color(1.0, 1.0, 1.0), roughness: 0.8, metalness: 0.0 }), // round 6: dark grey (~#3a3a3c as seen), not black
    soffit: std({ color: 0xb0603a, roughness: 0.95 }), // terracotta-painted belfry soffits glow orange in the photos
    dial: std({ map: dialTexture(), roughness: 0.6 }),
    louvre: std({ map: louvreTexture(), roughness: 0.55, metalness: 0.45 }), // bronze-anodised grille under each dial
    hands: std({ color: 0x6c6f72, roughness: 0.35, metalness: 0.75 }), // the hands read silver-grey in Herzog 2016
    black: std({ color: 0x141414, roughness: 0.45, metalness: 0.4 }),
    bronze: new MeshStandardMaterial({ color: 0x2c2722, roughness: 0.4, metalness: 0.8 }),
    steel: std({ color: 0x55585a, roughness: 0.6, metalness: 0.4 }),
    cap: std({ color: 0x5e1622, roughness: 0.28, metalness: 0.55, envMapIntensity: 1.0 }),
    silver: std({ color: 0xd8dadc, roughness: 0.35, metalness: 0.6 }),
    pavers: std({ map: tex('hifi/belltower/pavers-brick.jpg'), normalMap: tex('hifi/belltower/pavers-brick-n.jpg', { srgb: false }), roughness: 0.95 }),
    plaque: std({ map: tex('hifi/belltower/plaque.jpg', { aniso: 16 }), normalMap: tex('hifi/belltower/plaque-n.jpg', { srgb: false }), normalScale: new Vector2(0.8, 0.8), color: new Color(1.25, 1.2, 1.15), roughness: 0.48, metalness: 0.2 }), // cast bronze; round 6: clean 2048 px redraw (make-plaque.py), legible
    bronzeHi: std({ color: 0xb48a52, roughness: 0.3, metalness: 0.95 }), // polished bronze rim + relief crest
    lampE: std({ color: 0xfff4e0, emissive: 0xffcf8a, emissiveIntensity: 1.6, roughness: 0.4 }), // vault downlight lens
    glass: std({ color: 0xf2ecd8, roughness: 0.2, emissive: 0x2a2416 }),
  };
  const B = Object.fromEntries(Object.keys(M).filter((k) => k !== 'bronze').map((k) => [k, new Buf(M[k])]));
  const F = Object.fromEntries(['brick', 'ashlar', 'stone', 'dial', 'cap', 'silver', 'soffit', 'granite'].map((k) => [k, new Buf(M[k])]));
  const sb = 1 / 3.2, sa = 1 / 2.4, ss = 1 / 2.4;

  // ================= base (0-9.1 m): open 4-way arcade on four rusticated corner piers (v2) =================
  // 07-base-arcade-night-piers + style sheet: charcoal granite plinths with chamfered caps (0-1.1 m) under each pier; banded
  // Indiana-limestone rustication with deep V-groove horizontal joints (~0.45 m courses, real geometry); a moulded impost
  // band at the springing (4.3-4.6 m); one open semicircular arch per face, 2.4 m wide, crown 5.8 m, with radiating
  // voussoirs and a projecting keystone; a ribbed groin vault over the walk-through; a stepped cornice to 9.1 m.
  const AO = 1.2, R = AO, SP = Y.spring; // arch half-width = vault radius; springing
  const G0 = 0.035; // V-groove depth (= bevel height: a 45 deg V)
  const PJ = H.plinth - H.base; // granite plinth projection beyond the ashlar face
  const courses = (y0, y1) => { const n = Math.max(1, Math.round((y1 - y0) / 0.45)), h = (y1 - y0) / n; return Array.from({ length: n }, (_, i) => [y0 + i * h, y0 + (i + 1) * h]); };
  const IMP0 = SP - 0.3; // impost band 4.30-4.60
  const lowC = courses(Y.plinth, IMP0), upC = courses(SP, Y.baseTop);
  // course ci samples the inside of texture course (ci % 4) of ashlar-rust.jpg (4 courses per tile, baked joints skipped)
  const rowMap = (ci, ya, yb) => { const r = ci % 4, v0 = 1 - (r + 1) / 4 + 0.024, v1 = 1 - r / 4 - 0.024; return (y) => v0 + ((y - ya) / (yb - ya)) * (v1 - v0); };
  const vgroove = (ya, yb) => [[ya, -G0], [ya + G0, 0], [yb - G0, 0], [yb, -G0]];
  const piers = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([su, sv]) => {
    const u = [su * AO, su * H.base].sort((a, b) => a - b), v = [sv * AO, sv * H.base].sort((a, b) => a - b);
    return [u[0], u[1], v[0], v[1]];
  });
  for (const r of piers) {
    // granite plinth: base fillet, honed shaft, chamfered cap
    sweep(B.granite, r, [[0, PJ + 0.025], [0.07, PJ + 0.025], [0.07, PJ], [Y.plinth - 0.14, PJ], [Y.plinth, 0.004], [Y.plinth, -G0]], { su: 1, vy: (y) => y / 1.2 });
    lowC.forEach(([ya, yb], ci) => sweep(B.rust, r, vgroove(ya, yb), { su: sa, vy: rowMap(ci, ya, yb) }));
    // moulded impost band: bevelled bed, face, fillet, drip
    sweep(B.stone, r, [[IMP0, -G0], [IMP0, 0.01], [IMP0 + 0.07, 0.06], [IMP0 + 0.19, 0.06], [IMP0 + 0.19, 0.09], [SP - 0.025, 0.09], [SP, 0.065], [SP, 0]], { su: ss, vy: (y) => y * ss });
  }
  // rusticated wall over the arches (outer faces): each groove-profile strip runs from the voussoir ring (s = +-sc(y),
  // tucked 2 cm under it) out to the mitred tower corner
  const VW = 0.48, VP = 0.025, RE = R + VW, RT = RE - 0.02; // voussoir ring width / projection; ashlar tuck radius
  const NV = 13, SUB = 2, NA = NV * SUB; // voussoirs (odd: the middle one is the keystone), arc samples
  const scl = (y) => (y - SP < RT ? Math.sqrt(Math.max(0, RT * RT - (y - SP) ** 2)) : 0);
  upC.forEach(([ya, yb], i) => {
    const vy = rowMap(lowC.length + 1 + i, ya, yb), prof = vgroove(ya, yb);
    for (let j = 0; j < 3; j++) {
      const [y0, e0] = prof[j], [y1, e1] = prof[j + 1], n = y0 < SP + RT ? Math.max(1, Math.ceil((y1 - y0) / 0.09)) : 1;
      for (let m = 0; m < n; m++) {
        const yA = y0 + ((y1 - y0) * m) / n, yB = y0 + ((y1 - y0) * (m + 1)) / n, eA = e0 + ((e1 - e0) * m) / n, eB = e0 + ((e1 - e0) * (m + 1)) / n;
        const cA = scl(yA), cB = scl(yB), dA = H.base + eA, dB = H.base + eB;
        for (let k = 0; k < 4; k++) {
          const want = [nrm(k)[0] * (yB - yA), -(eB - eA), nrm(k)[2] * (yB - yA)];
          for (const sg of [-1, 1]) Q(B.rust, fp(k, sg * cA, yA, dA), fp(k, sg * dA, yA, dA), fp(k, sg * dB, yB, dB), fp(k, sg * cB, yB, dB), [[sg * cA * sa, vy(yA)], [sg * dA * sa, vy(yA)], [sg * dB * sa, vy(yB)], [sg * cB * sa, vy(yB)]], want);
        }
      }
    }
  });
  // voussoirs + keystone, then the barrel / groin-vault intrados, ribs, boss and downlight
  const ang = (i) => Math.PI - (Math.PI * i) / NA; // arc sample i = 0..NA (left springing -> right springing)
  const arcP = (k, t, r, d) => fp(k, r * Math.cos(t), SP + r * Math.sin(t), d);
  const yK = SP + RE + 0.22; // keystone top
  for (let k = 0; k < 4; k++) {
    const n = nrm(k), tg = tng(k);
    const rad = (t) => [tg[0] * Math.cos(t), Math.sin(t), tg[2] * Math.cos(t)]; // in-plane direction away from the arch axis
    const tan = (t) => [-tg[0] * Math.sin(t), Math.cos(t), -tg[2] * Math.sin(t)]; // direction of increasing t
    const mix = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const neg = (a) => a.map((x) => -x);
    for (let iv = 0; iv < NV; iv++) {
      const key = iv === (NV - 1) / 2, dF = H.base + (key ? 0.075 : VP), dJ = H.base - 0.012, JA = 0.009;
      const ta = ang(iv * SUB), tb = ang((iv + 1) * SUB), t0 = iv === 0 || key ? ta : ta - JA, t1 = iv === NV - 1 || key ? tb : tb + JA;
      const rTop = (t) => (key ? (yK - SP) / Math.sin(t) : RE);
      for (let m = 0; m < SUB; m++) {
        const s0 = t0 + ((t1 - t0) * m) / SUB, s1 = t0 + ((t1 - t0) * (m + 1)) / SUB;
        const U = (t, r) => [(r * Math.cos(t)) * ss, (SP + r * Math.sin(t)) * ss];
        Q(B.stone, arcP(k, s0, R, dF), arcP(k, s1, R, dF), arcP(k, s1, rTop(s1), dF), arcP(k, s0, rTop(s0), dF), [U(s0, R), U(s1, R), U(s1, rTop(s1)), U(s0, rTop(s0))], n);
        if (!key) Q(B.stone, arcP(k, s0, RE, dF), arcP(k, s1, RE, dF), arcP(k, s1, RE, H.base - G0), arcP(k, s0, RE, H.base - G0), null, rad((s0 + s1) / 2)); // extrados return
        else Q(B.stone, arcP(k, s0, R, H.base + VP), arcP(k, s1, R, H.base + VP), arcP(k, s1, R, dF), arcP(k, s0, R, dF), null, neg(rad((s0 + s1) / 2))); // keystone soffit
      }
      // V-joints between voussoirs (front edge -> joint line behind the face), or the keystone's flanks
      if (key) {
        Q(B.stone, arcP(k, t0, R, dF), arcP(k, t0, rTop(t0), dF), arcP(k, t0, rTop(t0), dJ), arcP(k, t0, R, dJ), null, tan(t0));
        Q(B.stone, arcP(k, t1, R, dF), arcP(k, t1, rTop(t1), dF), arcP(k, t1, rTop(t1), dJ), arcP(k, t1, R, dJ), null, neg(tan(t1)));
        Q(B.stone, arcP(k, t0, rTop(t0), dF), arcP(k, t1, rTop(t1), dF), arcP(k, t1, rTop(t1), dJ), arcP(k, t0, rTop(t0), dJ), null, [0, 1, 0]);
      } else {
        if (iv > 0) Q(B.stone, arcP(k, t0, R, dF), arcP(k, t0, RE, dF), arcP(k, ta, RE, dJ), arcP(k, ta, R, dJ), null, mix(tan(ta), n));
        if (iv < NV - 1) Q(B.stone, arcP(k, t1, R, dF), arcP(k, t1, RE, dF), arcP(k, tb, RE, dJ), arcP(k, tb, R, dJ), null, mix(neg(tan(tb)), n));
      }
    }
    // intrados: the arm's barrel runs from the face (d = H + VP) into the crossing and stops on the groin diagonals
    // (d = |s|), where it meets the neighbouring arm's barrel — i.e. the groin vault is the union of the two barrels
    for (let i = 0; i < NA; i++) {
      const t0 = ang(i), t1 = ang(i + 1), s0 = R * Math.cos(t0), s1 = R * Math.cos(t1), y0 = SP + R * Math.sin(t0), y1 = SP + R * Math.sin(t1), dE = H.base + VP;
      const N0 = neg(rad(t0)), N1 = neg(rad(t1)), L0 = (Math.PI - t0) * R * ss, L1 = (Math.PI - t1) * R * ss;
      quadN(B.stone, [fp(k, s0, y0, Math.abs(s0)), fp(k, s1, y1, Math.abs(s1)), fp(k, s1, y1, dE), fp(k, s0, y0, dE)], [N0, N1, N1, N0],
        [[L0, Math.abs(s0) * ss], [L1, Math.abs(s1) * ss], [L1, dE * ss], [L0, dE * ss]]);
      // transverse rib (arch band) where the arm meets the crossing: d = R .. R + 0.2, 6 cm deep
      const rb = R - 0.06, rt = R + 0.03, dA = R, dB = R + 0.2;
      quadN(B.stone, [arcP(k, t0, rb, dA), arcP(k, t1, rb, dA), arcP(k, t1, rb, dB), arcP(k, t0, rb, dB)], [N0, N1, N1, N0], [[L0, 0], [L1, 0], [L1, 0.08], [L0, 0.08]]);
      Q(B.stone, arcP(k, t0, rb, dA), arcP(k, t1, rb, dA), arcP(k, t1, rt, dA), arcP(k, t0, rt, dA), null, neg(n));
      Q(B.stone, arcP(k, t0, rb, dB), arcP(k, t1, rb, dB), arcP(k, t1, rt, dB), arcP(k, t0, rt, dB), null, n);
    }
  }
  // diagonal ribs under the groins: centre line (R cos t, SP + R sin t, +-R cos t), an ellipse in the diagonal plane
  {
    const RW = 0.085, RD = 0.075, EMB = 0.13, sq2 = Math.SQRT2;
    for (const sd of [1, -1]) {
      const lat = [1 / sq2, 0, -sd / sq2];
      const at = (t) => {
        const c = [R * Math.cos(t), SP + R * Math.sin(t), sd * R * Math.cos(t)];
        let nn = [-Math.cos(t) / sq2, -sq2 * Math.sin(t), (-sd * Math.cos(t)) / sq2]; const l = Math.hypot(...nn); nn = nn.map((x) => x / l);
        const off = (a, b) => [c[0] + nn[0] * a + lat[0] * b, c[1] + nn[1] * a, c[2] + nn[2] * a + lat[2] * b];
        return { nn, bl: off(RD, -RW), br: off(RD, RW), tl: off(-EMB, -RW), tr: off(-EMB, RW) };
      };
      for (let i = 0; i < NA; i++) {
        const a = at(ang(i)), b = at(ang(i + 1)), L0 = (i / NA) * 2.4, L1 = ((i + 1) / NA) * 2.4;
        quadN(B.stone, [a.bl, b.bl, b.br, a.br], [a.nn, b.nn, b.nn, a.nn], [[L0, 0], [L1, 0], [L1, 0.07], [L0, 0.07]]);
        Q(B.stone, a.tl, b.tl, b.bl, a.bl, null, lat.map((x) => -x));
        Q(B.stone, a.br, b.br, b.tr, a.tr, null, lat);
      }
    }
  }
  // crown boss with the recessed warm downlight
  {
    const yc = SP + R, rB = 0.2, rL = 0.11, yb = yc - 0.12, yl = yc - 0.04, n8 = 12;
    for (let i = 0; i < n8; i++) {
      const a0 = (i / n8) * Math.PI * 2, a1 = ((i + 1) / n8) * Math.PI * 2, p = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], am = (a0 + a1) / 2;
      Q(B.stone, p(a0, rB, yb), p(a1, rB, yb), p(a1, rB, yc + 0.03), p(a0, rB, yc + 0.03), null, [Math.cos(am), 0, Math.sin(am)]);
      Q(B.stone, p(a0, rL, yb), p(a1, rL, yb), p(a1, rB, yb), p(a0, rB, yb), null, [0, -1, 0]);
      Q(B.stone, p(a0, rL, yb), p(a1, rL, yb), p(a1, rL, yl), p(a0, rL, yl), null, [-Math.cos(am), 0, -Math.sin(am)]);
      T(B.lampE, [0, yl, 0], p(a0, rL, yl), p(a1, rL, yl), [0.5, 0.5], [0.5, 0.5], [0.5, 0.5]);
    }
  }
  const downlight = new PointLight(0xffc98a, 6, 10, 1.6); downlight.position.set(...W(0, SP + R - 0.3, 0)); downlight.castShadow = false; downlight.name = 'belltower-vault-downlight';
  // stepped base cornice: fillet, two fasciae, cyma (chamfer), corona, then the ledge back to the brick shaft
  {
    const b0 = Y.baseTop;
    sweep(B.stone, [-H.base, H.base, -H.base, H.base], [[b0, -G0], [b0, 0.03], [b0 + 0.13, 0.03], [b0 + 0.13, 0.065], [b0 + 0.25, 0.065], [b0 + 0.4, H.baseCor - H.base - 0.02],
      [Y.baseCor - 0.08, H.baseCor - H.base - 0.02], [Y.baseCor - 0.08, H.baseCor - H.base], [Y.baseCor, H.baseCor - H.base], [Y.baseCor, H.shaft - H.base]], { su: ss, vy: (y) => y * ss });
  }

  // ================= brick shaft: one deep slot per face, flush control joints, limestone blocks, bands =================
  // Hero pass, measured on the full-res Herzog 2016 photos (both shot from the west, looking at the W corner): every face
  // has ONE deep vertical slot (~0.12 m wide) 35 % in from the N or S corner, a flush light control joint 35 % in from the
  // E or W corner, and a horizontal control joint mid-way up each brick run. The 1.4 m strip between slot and joint is
  // capped above and below every band (and under the cornice) by a slightly proud limestone block ~0.33 m tall.
  // Face k's left end (seen from outside) is the corner it shares with face k + 1: faces 0/2 (SE/NW) start at the S/N
  // corner, so their slot is at s = -0.7; faces 1/3 (SW/NE) end at the S/N corner, so theirs is at s = +0.7.
  const SLW = 0.06, SLD = 0.15, JW = 0.008;
  const runs = [[Y.baseCor, Y.bands[0]], [Y.bands[0] + Y.bandH, Y.bands[1]], [Y.bands[1] + Y.bandH, Y.bands[2]], [Y.bands[2] + Y.bandH, Y.shaftTop]];
  for (let k = 0; k < 4; k++) {
    const sc = k % 2 ? 0.7 : -0.7, js = -sc, d0 = H.shaft, dS = H.shaft - SLD;
    const segs = [[-H.shaft, sc - SLW, 0], [sc - SLW, sc + SLW, 1], [sc + SLW, H.shaft, 0]];
    const bs0 = sc < js ? sc + SLW : js, bs1 = sc < js ? js : sc - SLW; // stone-block strip between the slot and the joint
    for (const [y0, y1] of runs) {
      segs.forEach(([s0, s1, slot]) => rect(slot ? B.brickDk : B.brick, k, s0, s1, y0, y1, slot ? dS : d0, sb));
      side(B.brickDk, k, sc - SLW, y0, y1, d0, dS, 1, sb); side(B.brickDk, k, sc + SLW, y0, y1, d0, dS, -1, sb);
      // flush control joints (5 mm proud so they never z-fight): vertical at js, horizontal mid-run
      rect(B.joint, k, js - JW, js + JW, y0, y1, d0 + 0.005);
      const ym = (y0 + y1) / 2 + 0.4;
      rect(B.joint, k, -H.shaft, sc - SLW, ym - JW, ym + JW, d0 + 0.005); rect(B.joint, k, sc + SLW, H.shaft, ym - JW, ym + JW, d0 + 0.005);
      // limestone blocks at the top and bottom of the run, between slot and joint
      for (const [ya, yb] of [[y1 - 0.33, y1], [y0, y0 + 0.33]]) {
        const dB = d0 + 0.018;
        rect(B.stone, k, bs0, bs1, ya, yb, dB, ss);
        side(B.stone, k, bs0, ya, yb, dB, d0, -1); side(B.stone, k, bs1, ya, yb, dB, d0, 1);
        Q(B.stone, fp(k, bs0, ya, dB), fp(k, bs1, ya, dB), fp(k, bs1, ya, d0), fp(k, bs0, ya, d0), null, [0, -1, 0]);
        Q(B.stone, fp(k, bs0, yb, dB), fp(k, bs1, yb, dB), fp(k, bs1, yb, d0), fp(k, bs0, yb, d0), null, [0, 1, 0]);
      }
      // slot floor / head so the hollow shaft never shows through
      Q(B.brickDk, fp(k, sc - SLW, y0, d0), fp(k, sc + SLW, y0, d0), fp(k, sc + SLW, y0, dS), fp(k, sc - SLW, y0, dS), null, [0, 1, 0]);
      Q(B.brickDk, fp(k, sc - SLW, y1, d0), fp(k, sc + SLW, y1, d0), fp(k, sc + SLW, y1, dS), fp(k, sc - SLW, y1, dS), null, [0, -1, 0]);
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
    // Herzog 2016: a bronze louvre grille (~1.24 x 0.55 m) in a thin limestone frame ~0.4 m under each dial, then a big
    // projecting hood box (~1.9 m wide, 0.5 m front, ~0.55 m out) whose underside slopes back to the wall over the cornice
    const lw = 0.62, ly0 = 34.45, ly1 = 34.95, ld = H.clock + 0.005, fw = 0.07, fd = H.clock + 0.04;
    Q(B.louvre, fp(k, -lw, ly0, ld), fp(k, lw, ly0, ld), fp(k, lw, ly1, ld), fp(k, -lw, ly1, ld), [[0, 0], [1, 0], [1, 1], [0, 1]], nrm(k));
    for (const [s0, s1, y0, y1] of [[-lw - fw, lw + fw, ly1, ly1 + fw], [-lw - fw, lw + fw, ly0 - fw, ly0], [-lw - fw, -lw, ly0, ly1], [lw, lw + fw, ly0, ly1]]) {
      rect(B.stone, k, s0, s1, y0, y1, fd, ss);
      side(B.stone, k, s0, y0, y1, fd, H.clock, -1, ss); side(B.stone, k, s1, y0, y1, fd, H.clock, 1, ss);
      Q(B.stone, fp(k, s0, y1, fd), fp(k, s1, y1, fd), fp(k, s1, y1, H.clock), fp(k, s0, y1, H.clock), null, [0, 1, 0]);
      Q(B.stone, fp(k, s0, y0, fd), fp(k, s1, y0, fd), fp(k, s1, y0, H.clock), fp(k, s0, y0, H.clock), null, [0, -1, 0]);
    }
    const hw = 0.95, dF = H.clock + 0.55, hf0 = 33.85, hf1 = 34.32, ht = 34.36, hb = 33.64;
    rect(B.stone, k, -hw, hw, hf0, hf1, dF, ss);
    const L1 = Math.hypot(dF - H.clock, ht - hf1), L2 = Math.hypot(dF - H.clock, hf0 - hb);
    Q(B.stone, fp(k, -hw, hf1, dF), fp(k, hw, hf1, dF), fp(k, hw, ht, H.clock), fp(k, -hw, ht, H.clock), [[-hw * ss, 0], [hw * ss, 0], [hw * ss, L1 * ss], [-hw * ss, L1 * ss]], [nrm(k)[0] * 0.07, 1, nrm(k)[2] * 0.07]);
    Q(B.stone, fp(k, -hw, hf0, dF), fp(k, hw, hf0, dF), fp(k, hw, hb, H.clock), fp(k, -hw, hb, H.clock), [[-hw * ss, 0], [hw * ss, 0], [hw * ss, L2 * ss], [-hw * ss, L2 * ss]], [nrm(k)[0] * 0.38, -1, nrm(k)[2] * 0.38]);
    for (const [s, dir] of [[-hw, -1], [hw, 1]]) {
      const a = fp(k, s, hf0, dF), b = fp(k, s, hf1, dF), c = fp(k, s, ht, H.clock), d = fp(k, s, hb, H.clock);
      Q(B.stone, d, a, b, c, [[H.clock * ss, hb * ss], [dF * ss, hf0 * ss], [dF * ss, hf1 * ss], [H.clock * ss, ht * ss]], tng(k).map((x) => x * dir));
    }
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
    // 5 standing seams per face (Herzog): thin raised ridges converging on the apex
    const L = Math.hypot(H.eave, Y.apex - e0), nn = [nrm(k)[0] * (Y.apex - e0) / L, H.eave / L, nrm(k)[2] * (Y.apex - e0) / L];
    for (let i = 1; i <= 5; i++) {
      const s = -H.eave + (2 * H.eave * i) / 6, w = 0.055, lift = 0.06;
      const p0 = fp(k, s, e0, H.eave), off = (p, f) => [p[0] * (1 - f), p[1] + (Y.apex - p[1]) * f, p[2] * (1 - f)];
      const top0 = [p0[0] + nn[0] * lift, p0[1] + nn[1] * lift, p0[2] + nn[2] * lift], t = tng(k);
      const l0 = [p0[0] - t[0] * w, p0[1], p0[2] - t[2] * w], r0 = [p0[0] + t[0] * w, p0[1], p0[2] + t[2] * w];
      const end = off(top0, 0.82);
      T(B.silver, l0, top0, end, [0, 0], [1, 0], [1, 1]); T(B.silver, top0, r0, end, [0, 0], [1, 0], [1, 1]);
    }
    // hip rib (corner)
    const c0 = fp(k, H.eave + 0.03, e0, H.eave + 0.03), t = tng(k), n0 = nrm(k), w = 0.07;
    const l = [c0[0] - t[0] * w, c0[1] + 0.02, c0[2] - t[2] * w], r = [c0[0] - n0[0] * w, c0[1] + 0.02, c0[2] - n0[2] * w], top = [c0[0] * 0.98 + 0, c0[1] + 0.09, c0[2] * 0.98];
    T(B.silver, l, top, [0, Y.apex + 0.08, 0], [0, 0], [1, 0], [1, 1]); T(B.silver, top, r, [0, Y.apex + 0.08, 0], [0, 0], [1, 0], [1, 1]);
  }
  ledge(B.silver, H.eave + 0.02, 0, Y.eave, -1);
  // Herzog: the top of the roof turns into a steeper white/silver needle pyramid that carries the ringed finial
  { const sy0 = 46.6, sy1 = 47.35, sh = 0.36;
    for (let k = 0; k < 4; k++) T(B.silver, fp(k, -sh, sy0, sh), fp(k, sh, sy0, sh), [0, sy1, 0], [0, 0], [1, 0], [0.5, 1]); }
  // finial: stacked collars and rings, then the needle to the OSM tip
  const fin = [];
  { const f0 = 47.3, prof = [[0, 0], [0.09, 0], [0.09, 0.05], [0.06, 0.08], [0.06, 0.14], [0.085, 0.16], [0.085, 0.2], [0.055, 0.23], [0.055, 0.32], [0.08, 0.34], [0.08, 0.38], [0.05, 0.41], [0.05, 0.5], [0.07, 0.52], [0.07, 0.56], [0.035, 0.6], [0.02, 0.9], [0.006, Y.tip - f0]].map(([r, h]) => new Vector2(r, h));
    const g = new LatheGeometry(prof, 12); g.translate(...W(0, f0, 0)); fin.push(g); }
  const finMesh = new Mesh(fin[0], M.silver); finMesh.castShadow = true;

  // ================= plaza: tumbled pavers, limestone curb, plaque, lamps, benches =================
  // The tower stands at the west edge of the WALC plaza (Apple Maps walc-w). Round 7: the pavers under and round it are
  // red-brown / brown / charcoal tumbled 0.2 x 0.1 m units in herringbone (time-capsule photo), not the grey cobbles of
  // round 1-6 (texture: reference/hifi/belltower/make-pavers.py). A N-S planting strip on the west with clipped hedges and
  // pink begonias (Street View night frames).
  const circ = (r, n = 64) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]; });
  // Round 8 (3 Dec, coordinator): the brick paving is a round plaza (r 7.8 m) that takes in the four lamps and benches,
  // flat on the west where it meets the planting strip, edged by a flush limestone band. noGrass keeps the walk-mode tufts
  // off it (they grew through the old square).
  const PR = 7.8, PX = -6.3, PN = 72;
  const plazaPoly = Array.from({ length: PN }, (_, i) => { const a = (i / PN) * Math.PI * 2; return [Math.max(PX, C[0] + Math.cos(a) * PR), C[1] + Math.sin(a) * PR]; });
  fillPoly(B.pavers, plazaPoly, 0.03, 1 / 2.4);
  for (let i = 0; i < PN; i++) { // limestone edge band on the arc (not along the flat west chord)
    const a0 = (i / PN) * Math.PI * 2, a1 = ((i + 1) / PN) * Math.PI * 2;
    const P = (a, r) => [C[0] + Math.cos(a) * r, 0.034, C[1] + Math.sin(a) * r];
    if (P(a0, PR)[0] < PX + 0.05 || P(a1, PR)[0] < PX + 0.05) continue;
    B.stone.q(P(a0, PR - 0.3), P(a1, PR - 0.3), P(a1, PR), P(a0, PR), 1 / 2.4, 1 / 2.4);
  }
  const noGrass = [plazaPoly];
  // clear: the world's path layer drew a concrete ring walk (OSM footway) over the brick; it now stops at the plaza edge
  const clear = [circ(PR + 0.4, 48)];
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
    // clipped boxwood as separate ~1.7 m mounds (not one continuous wall), each with a stepped-in top to soften the box
    const nH = Math.max(1, Math.round((z1 - z0 - 0.4) / 1.9)), lH = (z1 - z0 - 0.4) / nH;
    for (let i = 0; i < nH; i++) {
      const za = z0 + 0.2 + i * lH + 0.12, zb = za + lH - 0.24;
      wbox(B.hedge, -10.15, za, -8.95, zb, 0.15, 0.68, 1 / 1.5);
      wbox(B.hedge, -10.05, za + 0.1, -9.05, zb - 0.1, 0.68, 0.8, 1 / 1.5);
    }
    wbox(B.bed, -8.9, z0 + 0.2, -6.6, z1 - 0.2, 0.15, 0.3, 1 / 1.2);
    // collider = the clipped hedge only (0.8 m); the 0.15 m curb and 0.3 m bed are steps (round 8: was a module-height prism)
    site.push({ poly: [[-10.15, z0 + 0.2], [-8.95, z0 + 0.2], [-8.95, z1 - 0.2], [-10.15, z1 - 0.2]], baseY: 0, topY: 0.8 });
  }
  // (round 5: the tall dark square post by the NW corner was removed. The coordinator review found nothing like it in the plaza.)
  // bronze time-capsule plaque in the paving under the tower (dedicated 14 Oct 1995; "time capsule below to be opened in 2095")
  // v2 (06-base-timecapsule-plaque): a 1.1 m cast-bronze medallion inlaid flush in the pavers at the exact centre of the
  // walk-through, C = (0.0, 0.7). Pavers sit at y 0.03; the lettered disc is 2.5 mm proud, the polished rim 4 mm, the
  // relief crest (tower between two trees on a ground line) and a fillet ring 4.5 mm — never more than 5 mm.
  {
    const y0 = 0.03, RM = 0.55, RD = 0.52, yD = y0 + 0.0025, yR = y0 + 0.004, yX = y0 + 0.0045, n = 64, KT = 0.49 / RM;
    const cs = (i, f = 0) => [Math.cos((i / n) * Math.PI * 2 + f), Math.sin((i / n) * Math.PI * 2 + f)];
    const up = [0, 1, 0];
    const PH = PLAQUE_PHI; // round 6: texture turned so the lettering reads upright to someone standing south of it, facing north
    for (let i = 0; i < n; i++) {
      const [c0, s0] = cs(i), [c1, s1] = cs(i + 1), [tc0, ts0] = cs(i, PH), [tc1, ts1] = cs(i + 1, PH);
      // lettered disc (plaque.jpg; texture "up" = the tower's -v side), CCW from above
      T(B.plaque, [0, yD, 0], [c1 * RD, yD, s1 * RD], [c0 * RD, yD, s0 * RD], [0.5, 0.5], [0.5 - tc1 * RD * KT, 0.5 + ts1 * RD * KT], [0.5 - tc0 * RD * KT, 0.5 + ts0 * RD * KT]); // u mirrored (round 5: the text read backwards)
      // polished rim: top annulus + outer wall down to the pavers + inner wall down to the disc
      Q(B.bronzeHi, [c0 * RD, yR, s0 * RD], [c1 * RD, yR, s1 * RD], [c1 * RM, yR, s1 * RM], [c0 * RM, yR, s0 * RM], null, up);
      Q(B.bronzeHi, [c0 * RM, y0 - 0.002, s0 * RM], [c1 * RM, y0 - 0.002, s1 * RM], [c1 * RM, yR, s1 * RM], [c0 * RM, yR, s0 * RM], null, [(c0 + c1) / 2, 0, (s0 + s1) / 2]);
      Q(B.bronzeHi, [c0 * RD, yD, s0 * RD], [c1 * RD, yD, s1 * RD], [c1 * RD, yR, s1 * RD], [c0 * RD, yR, s0 * RD], null, [-(c0 + c1) / 2, 0, -(s0 + s1) / 2]);
      // raised fillet ring inside the lettering band
      Q(B.bronzeHi, [c0 * 0.432, yX, s0 * 0.432], [c1 * 0.432, yX, s1 * 0.432], [c1 * 0.442, yX, s1 * 0.442], [c0 * 0.442, yX, s0 * 0.442], null, up);
    }
    // (round 5: the separate relief-crest plates were removed. They sat misaligned over the texture's own crest, which already shows it.)
  }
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
      solids.push({ poly: circ(0.25, 8).map(([px, pz]) => [px - C[0] + x, pz - C[1] + z]), baseY: 0, topY: 4.3 });
    }
    // benches: plain Indiana-limestone blocks, tangent to the plaza ring, between the lamps
    for (let i = 0; i < 4; i++) {
      const a = ANG + (i * Math.PI) / 2 + 0.32, r = 5.4, cx = C[0] + Math.cos(a) * r, cz = C[1] + Math.sin(a) * r;
      const tx = -Math.sin(a), tz = Math.cos(a), nx = Math.cos(a), nz = Math.sin(a), L = 0.95, Dp = 0.26, hh = 0.46;
      const pts = [[-L, -Dp], [L, -Dp], [L, Dp], [-L, Dp]].map(([l, d]) => [cx + tx * l + nx * d, cz + tz * l + nz * d]);
      for (let j = 0; j < 4; j++) { const [x0, z0] = pts[j], [x1, z1] = pts[(j + 1) % 4]; B.stone.q([x0, 0, z0], [x1, 0, z1], [x1, hh, z1], [x0, hh, z0]); }
      B.stone.q([pts[0][0], hh, pts[0][1]], [pts[3][0], hh, pts[3][1]], [pts[2][0], hh, pts[2][1]], [pts[1][0], hh, pts[1][1]]);
      solids.push({ poly: pts, baseY: 0, topY: hh }); // round 8: explicit top (the audit found these 45 m tall)
    }
  }
  const lampMesh = new Mesh(mergeGeometries(lampG.filter((g) => !g.userData.glass).map((g) => { g.deleteAttribute('uv'); return g; })), M.black);
  const glassMesh = new Mesh(mergeGeometries(lampG.filter((g) => g.userData.glass).map((g) => { g.deleteAttribute('uv'); return g; })), M.glass);
  lampMesh.castShadow = true;

  // ================= clock hands (rewritten each minute) =================
  const handBuf = () => {
    const b = new Buf(M.hands), now = new Date(), mi = now.getMinutes() + now.getSeconds() / 60, hr = (now.getHours() % 12) + mi / 60;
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
  // solids: ONLY the four corner piers at street level (granite plinth footprint, so the capsule never clips the plinth),
  // run up to the roof apex so the far proxy still reads as a tower; the shaft above is one elevated block whose underside
  // (5.85 m) clears the arch crowns (5.8 m) — the walk-through is open NE-SW and NW-SE. Lamps, benches, strip, post as before.
  const toXZ = ([u, v]) => { const w = W(u, 0, v); return [w[0], w[2]]; };
  for (const [u0, u1, v0, v1] of piers) {
    const e = PJ + 0.025;
    solids.push({ poly: [[u0 - e, v0 - e], [u1 + e, v0 - e], [u1 + e, v1 + e], [u0 - e, v1 + e]].map(toXZ), baseY: 0, topY: Y.apex });
  }
  const sq = (h) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(toXZ);
  solids.push({ poly: sq(H.baseCor), baseY: SP + AO + 0.05, topY: Y.tip });
  // the OSM ring (5.4 m square) — the loader drops the OSM massing block it covers
  const footprint = sq(PLAN.side / 2);
  // keep the generated nav open through both diagonals of the arcade
  // round 8: 3 m wide (a 4-connected lane on the 2 m nav grid at this 49 deg angle) and 12 m each way, past the lamp and
  // bench margins; the old 1.4 m x 5 m lanes left the base between the piers closed on the bots' map
  const navOpen = [Wd(0, 0, -1), Wd(-1, 0, 0)].map(([dx, , dz]) => [C[0] - dx * 12, C[1] - dz * 12, C[0] + dx * 12, C[1] + dz * 12, 3.0]);
  const tris = Object.values(B).reduce((s, b) => s + b.tris, 0) + bellMesh.geometry.attributes.position.count / 3 + finMesh.geometry.index.count / 3 + lampMesh.geometry.attributes.position.count / 3 + glassMesh.geometry.attributes.position.count / 3 + hands.geometry.attributes.position.count / 3;
  const trisFar = Object.values(F).reduce((s, b) => s + b.tris, 0);
  near3.add(hands);
  return {
    id: 'belltower', group, solids, footprints: [footprint], replaces: ['way/301837711'], lights: [downlight], navOpen, noGrass, clear,
    stats: { tris: Math.round(tris), trisFar, drawsNear: near3.children.length, drawsFar: far3.children.length },
    update() { updateHands(); },
  };
}
