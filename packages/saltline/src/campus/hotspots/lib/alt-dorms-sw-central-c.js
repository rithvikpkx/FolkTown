// alt/dorms-sw helper central-c: shared pieces for Peirce Hall, Young Hall and Pao Hall (Memorial Mall south / Grant St).
// Lives in lib/ so the hotspot glob skips it. Builds on the dorms-sw kit (merged CBufs per material, vertex colours) and the
// central-a / central-b helpers; adds what those three buildings need: multi-pane white sashes, blind (bricked-in) window
// panels, louvre screens, pier-and-strip bays, black hoop bike racks, a fire hydrant, and tree-trunk colliders.
// Pao Hall adds: buff brick, white horizontal corrugated cladding, the red herringbone plaza paving with its tan diamond
// grid, limestone seat walls, a round limestone planter, reed grass, the Brickhead sculptures, boulders and the driftwood
// horse.
import { std } from './common.js';
import { canvasTex, fq, fBox, rBox, vCyl, tube, blob, rng, fillPoly } from './alt-dorms-sw-kit.js';
import { addMat, sashes } from './alt-dorms-sw-central-a.js';

const cache = {};
const C = (k, f) => (cache[k] ??= f());

// ---------------------------------------------------------------- textures (canvas, <= 512 px)
// grey horizontal louvre blades (equipment screen / wall louvre): one tile = 1 m wide x 0.6 m (6 blades)
export const louvreTex = () => C('louvre', () => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#5c6062'; g.fillRect(0, 0, w, h);
  const n = 6, p = h / n;
  for (let i = 0; i < n; i++) {
    const y = i * p, gr = g.createLinearGradient(0, y, 0, y + p);
    gr.addColorStop(0, '#d2d4d2'); gr.addColorStop(0.55, '#a9acab'); gr.addColorStop(0.8, '#7d8182'); gr.addColorStop(1, '#3e4244');
    g.fillStyle = gr; g.fillRect(0, y + 2, w, p - 4);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y + 2, w, 2);
  }
}));
// white louvred vent panel (window opening filled with a painted louvre), one tile = the whole panel
export const ventTex = () => C('vent', () => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#e8e8e4'; g.fillRect(0, 0, w, h);
  for (let y = 14; y < h - 10; y += 11) { g.fillStyle = '#9fa3a3'; g.fillRect(10, y + 6, w - 20, 4); g.fillStyle = '#f6f6f2'; g.fillRect(10, y, w - 20, 5); }
  g.strokeStyle = '#d0d0cc'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
}));

// smooth limestone cladding panels (Young Hall ground floor and end walls, x02 / x03): one tile = 2 x 2 panels, each a
// slightly different cream tone with fine speckle, thin dark joints on the left and bottom edge of each panel
export const limePanelTex = () => C('limeP', () => canvasTex(256, 256, (g, w, h) => {
  const tones = ['#e3d9c5', '#ddd2bd', '#e6dccb', '#d8ccb6'];
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * 128, y = (i >> 1) * 128;
    g.fillStyle = tones[i]; g.fillRect(x, y, 128, 128);
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(${k % 2 ? '255,255,250' : '90,80,70'},${0.03 + ((k * 37) % 7) * 0.006})`; g.fillRect(x + ((k * 53) % 128), y + ((k * 97) % 128), 2, 2); }
    const gr = g.createLinearGradient(x, y, x, y + 128); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.05)');
    g.fillStyle = gr; g.fillRect(x, y, 128, 128);
    g.fillStyle = 'rgba(70,64,58,.75)'; g.fillRect(x, y, 2, 128); g.fillRect(x, y + 126, 128, 2);
    g.fillStyle = 'rgba(255,255,250,.35)'; g.fillRect(x + 2, y, 1, 126); g.fillRect(x + 2, y + 125, 126, 1);
  }
}));
// grey corrugated metal siding (penthouses, x03): one tile = 0.6 m wide (4 ribs) x 2.4 m, light streaking
export const corrTex = () => C('corr', () => canvasTex(128, 128, (g, w, h) => {
  for (let i = 0; i < 4; i++) {
    const x = i * 32, gr = g.createLinearGradient(x, 0, x + 32, 0);
    gr.addColorStop(0, '#6f7476'); gr.addColorStop(0.3, '#a6abac'); gr.addColorStop(0.55, '#c3c7c6'); gr.addColorStop(0.8, '#8c9192'); gr.addColorStop(1, '#666b6d');
    g.fillStyle = gr; g.fillRect(x, 0, 32, h);
  }
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(60,58,52,${0.03 + (k % 5) * 0.01})`; g.fillRect((k * 29) % w, 0, 2, h); }
}));
export function addCorr(K) { return addMat(K, 'corr', std({ map: corrTex(), roughness: 0.5, metalness: 0.45 }), [1 / 0.6, 1 / 2.4]); }
export function addLimeP(K) { return addMat(K, 'limeP', std({ map: limePanelTex(), roughness: 0.82 }), [1 / 2.5, 1 / 1.7]); }
// limestone panel wall on face f with holes; panels pw x ph (joints line up from s = 0 and y = 0 of the face)
export function limeWall(K, f, s0, s1, y0, y1, holes = [], { pw = 1.25, ph = 0.85, o = 0, bands = [] } = {}) {
  K.wall(addLimeP(K), f, s0, s1, y0, y1, holes, { o, bands, k: [1 / (2 * pw), 1 / (2 * ph)] });
}

export function addLouvre(K) { return addMat(K, 'louvre', std({ map: louvreTex(), roughness: 0.55, metalness: 0.35 }), [1, 1 / 0.6]); }
export function addVent(K) { return addMat(K, 'vent', std({ map: ventTex(), roughness: 0.6 })); }

// ---------------------------------------------------------------- facade pieces
// white multi-pane double-hung window in a brick opening: reveals, white frame, nx x ny lights per sash, stone sill
export function paneWin(K, f, s0, y0, s1, y1, { dep = 0.13, nx = 3, ny = 2, sill = K.B.lime, sillH = 0.09, sillO = 0.06, rev = K.B.brick, v, meet = true } = {}) {
  const B = K.B;
  K.window(f, s0, y0, s1, y1, { dep, rev, fr: B.wfr, sill: null, v: v ?? [0, 1, 2, 3, 5, 7][(K.R() * 6) | 0] });
  const t = 0.06; // a chunkier white frame than the kit's
  fq(B.wfr, f, s0, y0, s1, y0 + t, -dep + 0.035); fq(B.wfr, f, s0, y1 - t, s1, y1, -dep + 0.035);
  fq(B.wfr, f, s0, y0, s0 + t, y1, -dep + 0.035); fq(B.wfr, f, s1 - t, y0, s1, y1, -dep + 0.035);
  sashes(K, f, s0 + t, y0 + t, s1 - t, y1 - t, { dep: dep - 0.005, nx, ny, buf: B.wfr, meet });
  if (sill) fBox(sill, f, s0 - 0.07, s1 + 0.07, -0.03, sillO, y0 - sillH, y0, 1 / 2.5);
}
// fixed upper light over a tall lower sash (Peirce courtyard, photo 02): white frame, transom at `tr` from the head
export function tallWin(K, f, s0, y0, s1, y1, { dep = 0.14, tr = 0.55, sill = K.B.lime, rev = K.B.brick, mull = false } = {}) {
  const B = K.B;
  K.window(f, s0, y0, s1, y1, { dep, rev, fr: B.wfr, sill: null, tr: y1 - tr, nm: mull ? 1 : 0, v: [0, 1, 2, 3, 5, 7][(K.R() * 6) | 0] });
  const t = 0.06;
  fq(B.wfr, f, s0, y0, s1, y0 + t, -dep + 0.035); fq(B.wfr, f, s0, y1 - t, s1, y1, -dep + 0.035);
  fq(B.wfr, f, s0, y0, s0 + t, y1, -dep + 0.035); fq(B.wfr, f, s1 - t, y0, s1, y1, -dep + 0.035);
  fBox(B.wfr, f, s0, s1, -dep + 0.02, -dep + 0.07, y1 - tr - 0.04, y1 - tr + 0.04, 1);
  if (sill) fBox(sill, f, s0 - 0.06, s1 + 0.06, -0.03, 0.06, y0 - 0.08, y0, 1 / 2.5);
}
// blind (bricked-in) window panel: brick infill recessed `dep` with brick reveals, a limestone sill proud of the wall
export function blindPanel(K, f, s0, y0, s1, y1, { dep = 0.1, sill = K.B.lime, buf = K.B.brick, col = [0.86, 0.84, 0.83], shade = 0.16 } = {}) {
  const k = K.kOf(buf);
  K.reveals(buf, f, s0, y0, s1, y1, dep);
  fq(buf, f, s0, y0, s1, y1 - shade, -dep, k[0], k[1], 0, col);
  // the head of the recess sits in its own shadow: a darker course under the lintel reads the depth without AO
  if (shade) fq(buf, f, s0, y1 - shade, s1, y1, -dep, k[0], k[1], 0, col.map((c) => c * 0.62));
  if (sill) fBox(sill, f, s0 - 0.08, s1 + 0.08, -0.03, 0.07, y0 - 0.1, y0, 1 / 2.5);
}
// white louvred vent panel in an opening (Peirce west front, 3rd ground bay)
export function ventPanel(K, f, s0, y0, s1, y1, { dep = 0.1, sill = K.B.lime } = {}) {
  const v = addVent(K);
  K.reveals(K.B.brick, f, s0, y0, s1, y1, dep);
  v.q(f.P(s0, y0, -dep), f.P(s1, y0, -dep), f.P(s1, y1, -dep), f.P(s0, y1, -dep), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  if (sill) fBox(sill, f, s0 - 0.07, s1 + 0.07, -0.03, 0.06, y0 - 0.09, y0, 1 / 2.5);
}
// grey horizontal-blade louvre screen wall from y0 to y1 on face f (s0..s1), steel posts every `post` m and a cap rail
export function louvreScreen(K, f, s0, s1, y0, y1, { o = 0, post = 2.4 } = {}) {
  const B = K.B, L = addLouvre(K);
  fq(L, f, s0, y0, s1, y1, o, 1, 1 / 0.6, y0);
  fq(L, f, s0, y0, s1, y1, o - 0.12, 1, 1 / 0.6, y0); // back face of the blades (seen from inside / above)
  const n = Math.max(1, Math.round((s1 - s0) / post));
  for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; fBox(B.dark, f, s - 0.06, s + 0.06, o - 0.14, o + 0.02, y0, y1 + 0.05, 1); }
  fBox(B.dark, f, s0, s1, o - 0.14, o + 0.03, y1 - 0.02, y1 + 0.08, 1);
}
// brick piers proud of the wall with recessed strips between them: returns the strip centres; wall drawn by the caller
export function piers(K, f, cs, pw, y0, y1, { pr = 0.12, buf = K.B.brick } = {}) {
  const k = K.kOf(buf)[0];
  for (let i = 0; i + 1 < cs.length; i++) { const s = (cs[i] + cs[i + 1]) / 2; fBox(buf, f, s - pw / 2, s + pw / 2, -0.02, pr, y0, y1, k); }
}

// ---------------------------------------------------------------- site furniture
// black steel inverted-U bike hoop, plane facing yaw (normal = (cos yaw, -sin yaw)), w wide x h tall, rounded top
export function hoop(K, x, z, yaw, { w = 0.62, h = 0.86, r = 0.024 } = {}) {
  const B = K.B, ux = Math.sin(yaw), uz = Math.cos(yaw), P = (a, y) => [x + ux * a, y, z + uz * a];
  const c = 0.16, pts = [P(-w / 2, 0), P(-w / 2, h - c)];
  for (let i = 1; i <= 3; i++) { const t = (i / 4) * (Math.PI / 2); pts.push(P(-w / 2 + c - Math.cos(t) * c, h - c + Math.sin(t) * c)); }
  pts.push(P(-w / 2 + c, h), P(w / 2 - c, h));
  for (let i = 1; i <= 3; i++) { const t = (i / 4) * (Math.PI / 2); pts.push(P(w / 2 - c + Math.sin(t) * c, h - c + Math.cos(t) * c)); }
  pts.push(P(w / 2, h - c), P(w / 2, 0));
  for (let i = 0; i + 1 < pts.length; i++) tube(B.black, pts[i], pts[i + 1], r, 5);
}
// row of hoops from a to b, every sp m, planes facing `yaw`; bikes: share of hoops with a bike locked to them
export function hoopRow(K, a, b, yaw, { sp = 1.0, bikes = 0.4, pad = null } = {}) {
  const { B, R } = K, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(0, Math.round(L / sp));
  const cols = [B.black, B.dark, B.steel, B.car, B.frame, B.spandrel];
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    hoop(K, x, z, yaw);
    if (R() < bikes) { const sd = R() < 0.5 ? -0.16 : 0.16; K.bike(x + Math.cos(yaw) * sd, z - Math.sin(yaw) * sd, -yaw + Math.PI / 2 + (R() - 0.5) * 0.12, cols[(R() * cols.length) | 0]); }
  }
  if (pad) K.pave(pad, B.conc, 0.06);
}
// yellow fire hydrant (Purdue / West Lafayette: yellow body, bonnet, two hose nozzles + a pumper, chain)
export function hydrant(K, x, z, yaw = 0) {
  const B = K.B, c = Math.cos(yaw), s = Math.sin(yaw);
  vCyl(B.yellow, x, z, 0.17, 0, 0.1, 10); vCyl(B.yellow, x, z, 0.13, 0.1, 0.62, 10); vCyl(B.yellow, x, z, 0.16, 0.62, 0.68, 10);
  vCyl(B.yellow, x, z, 0.14, 0.68, 0.8, 10, undefined, 0.07); vCyl(B.yellow, x, z, 0.035, 0.8, 0.86, 5);
  for (const [dx, dz, r, l] of [[c, -s, 0.06, 0.12], [-c, s, 0.06, 0.12], [s, c, 0.08, 0.14]]) {
    tube(B.yellow, [x + dx * 0.1, 0.46, z + dz * 0.1], [x + dx * (0.1 + l), 0.46, z + dz * (0.1 + l)], r, 8, true);
  }
}
// low spreading juniper (Peirce west beds): a flattened cluster of dark green blobs
export function juniper(K, x, z, r = 0.9) {
  const { B, R } = K;
  // low spreading clump: several small flattened blobs, mostly the dark green
  for (let i = 0; i < 7; i++) { const a = R() * Math.PI * 2, d = R() * r * 0.6, rr = r * (0.3 + R() * 0.18); blob(R() < 0.85 ? B.shrub : B.shrub2, [x + Math.cos(a) * d, rr * 0.4, z + Math.sin(a) * d], rr, rr * 0.55, rr, R); }
}
// blue spruce / conifer: stacked tapering tiers of dark needles, a short trunk
export function spruce(K, x, z, h = 7, r = 1.8) {
  const { B, R } = K, n = 7;
  const nd = addMat(K, 'spruce', std({ color: 0x3c5a40, roughness: 0.95 })), nd2 = addMat(K, 'spruce2', std({ color: 0x324d37, roughness: 0.95 }));
  vCyl(B.wood || B.dark, x, z, 0.14, 0, h * 0.2, 6);
  for (let i = 0; i < n; i++) {
    const t = i / n, y0 = h * (0.1 + t * 0.78), y1 = y0 + h * 0.24, rr = r * (1 - t * 0.85) * (0.92 + R() * 0.16);
    vCyl(i % 2 ? nd2 : nd, x + (R() - 0.5) * 0.12, z + (R() - 0.5) * 0.12, rr, y0, Math.min(y1, h), 11, undefined, rr * 0.18);
  }
}
// grey steel utility / generator enclosure on a concrete pad
export function utilityBox(K, x, z, hx, hz, h, yaw = 0) {
  const B = K.B;
  rBox(B.conc, x, z, hx + 0.3, hz + 0.3, yaw, 0, 0.15, 1 / 3);
  rBox(B.steel, x, z, hx, hz, yaw, 0.15, h, 1); rBox(B.dark, x, z, hx + 0.04, hz + 0.04, yaw, h, h + 0.06, 1);
  const L = addLouvre(K); rBox(L, x, z, hx + 0.01, hz * 0.6, yaw, 0.6, h - 0.4, 1);
}

// ---------------------------------------------------------------- Pao Hall (reference/alt/pao-hall)
// buff / tan face brick (c01, c02): one tile = 1.625 m square, 8 bricks x 24 courses of modular brick in running bond, light
// mortar, gentle tone scatter and speckle
export const buffBrickTex = () => C('buff', () => canvasTex(512, 512, (g, w, h) => {
  const R = rng(77), nx = 8, ny = 24, bw = w / nx, bh = h / ny, m = 2.4;
  g.fillStyle = '#d9cdb6'; g.fillRect(0, 0, w, h);
  const tones = [[201, 151, 106], [196, 144, 99], [207, 160, 116], [191, 140, 97], [212, 167, 122], [199, 148, 101]];
  for (let r = 0; r < ny; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let i = 0; i < nx; i++) {
      const t = tones[(R() * tones.length) | 0], v = 0.93 + R() * 0.12;
      g.fillStyle = `rgb(${t.map((c) => Math.min(255, c * v) | 0).join(',')})`;
      for (const dx of [0, -w]) g.fillRect(i * bw + off + dx + m / 2, r * bh + m / 2, bw - m, bh - m);
    }
  }
  for (let k = 0; k < 2600; k++) { g.fillStyle = `rgba(${k % 3 ? '90,60,40' : '255,240,220'},${0.05 + R() * 0.08})`; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
}));
export function addBuff(K) { return addMat(K, 'buff', std({ map: buffBrickTex(), roughness: 0.9 }), [1 / 1.625, 1 / 1.625]); }
// white / silver horizontal corrugated metal (fly tower, studio box, c01): one tile = 2.4 m wide x 0.6 m (4 ribs)
export const whiteCorrTex = () => C('wcorr', () => canvasTex(64, 128, (g, w, h) => {
  for (let i = 0; i < 4; i++) {
    const y = i * 32, gr = g.createLinearGradient(0, y, 0, y + 32);
    gr.addColorStop(0, '#f3f5f5'); gr.addColorStop(0.35, '#e2e5e6'); gr.addColorStop(0.72, '#b9bec0'); gr.addColorStop(1, '#e8eaea');
    g.fillStyle = gr; g.fillRect(0, y, w, 32);
  }
  g.fillStyle = 'rgba(90,95,98,.3)'; g.fillRect(0, 0, 1, h);
}));
export function addCorrH(K) { return addMat(K, 'corrH', std({ map: whiteCorrTex(), roughness: 0.45, metalness: 0.3 }), [1 / 2.4, 1 / 0.6]); }
// carved terracotta brick of the Brickheads (x02-x04): one tile = 1.2 m around x 1.0 m up, 4 blocks x 6 courses, a few dark
// purple-brown bricks, dark joints
export const tcottaTex = () => C('tcotta', () => canvasTex(256, 256, (g, w, h) => {
  const R = rng(31), nx = 4, ny = 6, bw = w / nx, bh = h / ny;
  g.fillStyle = '#8a5a40'; g.fillRect(0, 0, w, h);
  const tones = ['#c8794b', '#d28659', '#bf7046', '#d99363', '#cb7d50'];
  for (let r = 0; r < ny; r++) for (let i = 0; i < nx; i++) {
    g.fillStyle = R() < 0.07 ? '#7a5550' : tones[(R() * tones.length) | 0];
    for (const dx of [0, -w]) g.fillRect(i * bw + (r % 2 ? bw / 2 : 0) + dx + 1.5, r * bh + 1.5, bw - 3, bh - 3);
  }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${k % 2 ? '60,35,25' : '235,190,150'},${0.06 + R() * 0.08})`; g.fillRect(R() * w, R() * h, 2, 2); }
}));
export function addTcotta(K) { return addMat(K, 'tcotta', std({ map: tcottaTex(), roughness: 0.85 })); }

// Pao plaza paving (x01, x05): small red clay pavers in herringbone, crossed by 0.45 m tan paver bands on a 45-degree
// diamond grid of d = 3 m. One tile = 3 sqrt 2 m square (so the diamond grid repeats); draw it in the rotated (u, v)
// frame. Use with K.pave(ring, buf, y, 1 / (3 * Math.SQRT2)).
export const paoPaveTex = () => C('paoPave', () => canvasTex(1024, 1024, (g, W) => {
  const R = rng(19), d = 3, T = d * Math.SQRT2, k = W / T / Math.SQRT2, w = d / 32, j = 0.008;
  g.fillStyle = '#5c3d33'; g.fillRect(0, 0, W, W);
  g.setTransform(k, k, k, -k, 0, 0); // u = (X + Z) / sqrt2, v = (X - Z) / sqrt2, metres
  const reds = ['#8e3f2f', '#9b4733', '#a5513b', '#87412f', '#7a3a2c', '#96452f'];
  const hs = (a, b, t) => { let n = Math.imul(a & 31, 73856093) ^ Math.imul(b & 31, 19349663) ^ Math.imul(t + 7, 83492791); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) % 9973; };
  for (let n1 = -44; n1 <= 72; n1++) for (let n2 = -30; n2 <= 30; n2++) {
    const ox = n1 + 2 * n2, oy = n1 - 2 * n2;
    if (ox < -4 || ox > 68 || oy < -36 || oy > 36) continue;
    for (const [t, x0, y0, x1, y1] of [[0, ox, oy, ox + 2, oy + 1], [1, ox + 2, oy - 1, ox + 3, oy + 1]]) {
      g.fillStyle = reds[hs(ox, oy, t) % reds.length];
      g.fillRect(x0 * w + j, y0 * w + j, (x1 - x0) * w - 2 * j, (y1 - y0) * w - 2 * j);
    }
  }
  // alternate diamonds a shade darker (fired in different batches)
  for (let a = -1; a < 3; a++) for (let b = -2; b < 2; b++) if ((a + b) & 1) { g.fillStyle = 'rgba(40,12,4,.08)'; g.fillRect(a * d, b * d, d, d); }
  const tans = ['#d9b88a', '#d0ab7c', '#dfc196', '#cba676'], bw = 0.45, pl = 0.3, ci = (i, r, s) => tans[((((i % 10) + 10) % 10) * 3 + r + s) % 4];
  for (let a = 0; a <= 2; a++) { // bands along v at u = a d
    const u0 = a * d - bw / 2; g.fillStyle = '#7d6a55'; g.fillRect(u0, -d - 0.6, bw, 2 * d + 1.2);
    for (let r = 0; r < 2; r++) for (let i = -14; i < 14; i++) { g.fillStyle = ci(i, r, a); g.fillRect(u0 + (r * bw) / 2 + j, i * pl + (r ? pl / 2 : 0) + j, bw / 2 - 2 * j, pl - 2 * j); }
  }
  for (let b = -1; b <= 1; b++) { // bands along u at v = b d
    const v0 = b * d - bw / 2; g.fillStyle = '#7d6a55'; g.fillRect(-0.6, v0, 2 * d + 1.2, bw);
    for (let r = 0; r < 2; r++) for (let i = -3; i < 24; i++) { g.fillStyle = ci(i, r, b + 5); g.fillRect(i * pl + (r ? pl / 2 : 0) + j, v0 + (r * bw) / 2 + j, pl - 2 * j, bw / 2 - 2 * j); }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${i % 2 ? '30,15,10' : '255,230,200'},${0.04 + R() * 0.06})`; g.fillRect(R() * W, R() * W, 2, 2); }
}));
export function addPaoPave(K) { return addMat(K, 'paoPave', std({ map: paoPaveTex(), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); }

// limestone bench row a -> b (x01, x03): thick buff limestone slabs (hairline joints every `seg` m) on square pedestal
// blocks at every joint. Returns the footprint ring (collider, top h; the gap under the slab is only 0.3 m).
export function seatWall(K, a, b, { h = 0.46, dep = 0.55, seg = 1.95, cap = 0.13 } = {}) {
  const B = K.B, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), yaw = -Math.atan2(dz, dx), ux = dx / L, uz = dz / L;
  const n = Math.max(1, Math.round(L / seg)), sl = L / n, ped = [1.0, 0.93, 0.8], slab = [1.06, 1.0, 0.87];
  for (let i = 0; i <= n; i++) { const m = Math.min(L - 0.2, Math.max(0.2, i * sl)); rBox(B.lime, a[0] + ux * m, a[1] + uz * m, 0.17, dep / 2 - 0.06, yaw, 0, h - cap, 1 / 2.5, ped); }
  for (let i = 0; i < n; i++) { const m = (i + 0.5) * sl; rBox(B.lime, a[0] + ux * m, a[1] + uz * m, sl / 2 - 0.008, dep / 2, yaw, h - cap, h, 1 / 2.5, slab); }
  const nx = -uz * dep / 2, nz = ux * dep / 2;
  return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
}
// round limestone planter (x01, x05): ring wall r (outer) x thickness t, height h, gravel / mulch fill. Returns a 12-gon
export function roundPlanter(K, x, z, r, h = 0.45, t = 0.25, { fill = K.B.mulch } = {}) {
  const B = K.B, N = 28, ri = r - t, P = (rr, a, y) => [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr];
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, u0 = (i / N) * 8, u1 = ((i + 1) / N) * 8;
    B.lime.q(P(r, a0, 0), P(r, a0, h), P(r, a1, h), P(r, a1, 0), 1, 1, [[u0, 0], [u0, h / 2.5], [u1, h / 2.5], [u1, 0]]);
    B.lime.q(P(ri, a1, 0), P(ri, a1, h), P(ri, a0, h), P(ri, a0, 0), 1, 1, [[u1, 0], [u1, h / 2.5], [u0, h / 2.5], [u0, 0]], [0.8, 0.78, 0.74]);
    B.lime.q(P(r, a0, h), P(ri, a0, h), P(ri, a1, h), P(r, a1, h), 1, 1, [[u0, 0], [u0, t / 2.5], [u1, t / 2.5], [u1, 0]]);
  }
  fillPoly(fill, Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return [x + Math.cos(a) * ri, z + Math.sin(a) * ri]; }), h - 0.1, 0.3);
  return Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });
}
// ornamental reed grass (feather reed / switchgrass, x01-x05): green blades with tan plumes, alpha-tested cards
export const reedTex = () => C('reed', () => canvasTex(128, 256, (g, w, h) => {
  const R = rng(11); g.clearRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const x0 = 10 + R() * (w - 20), lean = (R() - 0.5) * 34, top = 30 + R() * 70, plume = R() < 0.55;
    g.strokeStyle = ['#8f9150', '#a69c5e', '#7f8a45', '#b3a468'][(R() * 4) | 0]; g.lineWidth = 1.6 + R() * 1.2;
    g.beginPath(); g.moveTo(x0, h); g.quadraticCurveTo(x0 + lean * 0.3, (h + top) / 2, x0 + lean, top); g.stroke();
    if (plume) { g.strokeStyle = R() < 0.5 ? '#e0c58e' : '#cfb27a'; g.lineWidth = 3 + R() * 2; g.beginPath(); g.moveTo(x0 + lean, top); g.lineTo(x0 + lean * 1.15, top - 18 - R() * 22); g.stroke(); }
  }
}, { repeat: false }));
export function reedGrass(K, x, z, r = 0.5, h = 1.5) {
  const buf = addMat(K, 'reed', std({ map: reedTex(), alphaTest: 0.5, roughness: 0.95 })), uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + (K.R() - 0.5) * 0.4, c = Math.cos(a) * r, s = Math.sin(a) * r, tone = 0.88 + K.R() * 0.2;
    buf.q([x - c, 0, z - s], [x + c, 0, z + s], [x + c, h, z + s], [x - c, h, z - s], 1, 1, uv, [tone, tone, tone * 0.95]);
  }
}
// reed beds: fill a ring (convex-ish) with clumps on a jittered grid
export function reedBed(K, ring, { sp = 0.75, h = 1.4, mulch = true, skip = () => false } = {}) {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  if (mulch) fillPoly(K.B.mulch, ring, 0.05, 0.3);
  const inside = (x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  for (let x = Math.min(...xs) + sp / 2; x < Math.max(...xs); x += sp) for (let z = Math.min(...zs) + sp / 2; z < Math.max(...zs); z += sp) {
    const px = x + (K.R() - 0.5) * sp * 0.6, pz = z + (K.R() - 0.5) * sp * 0.6;
    if (inside(px, pz) && !skip(px, pz)) reedGrass(K, px, pz, 0.42 + K.R() * 0.15, h * (0.8 + K.R() * 0.35));
  }
}

// Brickhead (x02-x04): a monumental head carved from stacked brick on a round limestone plinth, facing yaw (forward =
// (cos yaw, -sin yaw)). Lathe of elliptical rings (side / front / back radii), carved nose, brow, lips and ears. Returns
// the collider rings [plinth (top 0.56 s), head (top ~3.36 s)].
export function brickhead(K, x, z, yaw, { s = 1 } = {}) {
  const B = K.B, TC = addTcotta(K), fw = [Math.cos(yaw), -Math.sin(yaw)], sd = [Math.sin(yaw), Math.cos(yaw)], y0 = 0.56 * s;
  vCyl(B.lime, x, z, 1.12 * s, 0, 0.42 * s, 24); vCyl(B.lime, x, z, 1.22 * s, 0.42 * s, y0, 24);
  const rows = [[0, 0.52, 0.52, 0.52], [0.8, 0.54, 0.56, 0.56], [0.95, 0.62, 0.7, 0.62], [1.2, 0.7, 0.8, 0.74], [1.6, 0.73, 0.83, 0.85], [2.0, 0.72, 0.8, 0.86], [2.3, 0.66, 0.72, 0.8], [2.55, 0.52, 0.55, 0.62], [2.72, 0.3, 0.32, 0.38], [2.8, 0.02, 0.02, 0.02]];
  const N = 18;
  const P = (row, i) => { const [y, rs, rf, rb] = row, a = (i / N) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), r = (c >= 0 ? rf : rb) * c * c + rs * sn * sn;
    return [x + (fw[0] * c + sd[0] * sn) * r * s, y0 + y * s, z + (fw[1] * c + sd[1] * sn) * r * s]; };
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < N; i++) {
    const u0 = (i / N) * 4, u1 = ((i + 1) / N) * 4, v0 = rows[j][0], v1 = rows[j + 1][0];
    TC.q(P(rows[j], i), P(rows[j + 1], i), P(rows[j + 1], i + 1), P(rows[j], i + 1), 1, 1, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]);
  }
  const F = (f, side, hx, hz, ya, yb) => rBox(TC, x + (fw[0] * f + sd[0] * side) * s, z + (fw[1] * f + sd[1] * side) * s, hx * s, hz * s, yaw, y0 + ya * s, y0 + yb * s, 1);
  F(0.86, 0, 0.12, 0.11, 1.42, 1.85); // nose
  F(0.9, 0, 0.07, 0.15, 1.38, 1.46); // nostrils
  F(0.8, 0, 0.08, 0.42, 1.9, 2.02); // brow
  F(0.78, 0, 0.07, 0.22, 1.12, 1.26); // lips
  F(0.76, 0, 0.05, 0.16, 1.0, 1.08);
  for (const sg of [-1, 1]) { F(0.02, sg * 0.74, 0.15, 0.06, 1.42, 1.86); F(0.66, sg * 0.3, 0.07, 0.12, 1.68, 1.76); } // ears, eyelids
  const oct = (r) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [x + Math.cos(a) * r * s, z + Math.sin(a) * r * s]; });
  return [{ poly: oct(1.24), top: y0 }, { poly: oct(0.82), top: y0 + 2.8 * s }];
}
// field boulder (c01): subdivided octahedron with a radius field keyed on direction (no cracks), sunk a third into the ground
export function rock(K, x, z, r = 0.5, { seed = 1, flat = 0.7 } = {}) {
  const buf = addMat(K, 'stone', std({ color: 0xcfc8ba, roughness: 0.88 })), R = rng(seed);
  const ph = [R() * 6, R() * 6, R() * 6], rad = (v) => 0.8 + 0.2 * Math.sin(v[0] * 3.1 + ph[0]) * Math.cos(v[2] * 2.7 + ph[1]) + 0.12 * Math.sin(v[1] * 4.3 + ph[2]);
  const V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], Fc = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  const nrm = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); }, mid = (a, b) => nrm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  const out = (v) => { const k = rad(v) * r; return [x + v[0] * k, Math.max(0, (v[1] * k * flat) + r * 0.25), z + v[2] * k]; };
  const tone = 0.9 + R() * 0.15, col = [tone, tone, tone * 0.97], uv = [0, 0];
  const tri = (a, b, c) => buf.tri(out(a), out(b), out(c), uv, uv, uv, col);
  for (const [i, jj, kk] of Fc) {
    const a = V[i], b = V[jj], c = V[kk], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    for (const [p, q, w] of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) {
      const pq = mid(p, q), qw = mid(q, w), wp = mid(w, p);
      tri(p, pq, wp); tri(pq, q, qw); tri(wp, qw, w); tri(pq, qw, wp);
    }
  }
}
// driftwood horse (Deborah Butterfield style, c01): a grazing horse of twisted pale branches. forward = (cos yaw, -sin yaw)
export function driftHorse(K, x, z, yaw, { s = 1 } = {}) {
  const buf = addMat(K, 'drift', std({ color: 0xbcae98, roughness: 0.85 })), R = rng(53);
  const fw = [Math.cos(yaw), -Math.sin(yaw)], sd = [Math.sin(yaw), Math.cos(yaw)];
  const W = (a, y, b) => [x + (fw[0] * a + sd[0] * b) * s, y * s, z + (fw[1] * a + sd[1] * b) * s];
  const branch = (pts, r) => { for (let i = 0; i + 1 < pts.length; i++) tube(buf, W(...pts[i]), W(...pts[i + 1]), r * (1 - 0.25 * (i / pts.length)), 5, false, [0.9 + R() * 0.15, 0.9 + R() * 0.12, 0.88 + R() * 0.1]); };
  const j = (v) => v + (R() - 0.5) * 0.09;
  // torso: branches running lengthwise round an ellipsoid (c 0, 1.25), wobbling
  for (let k = 0; k < 13; k++) {
    const ph = (k / 13) * Math.PI * 2 + R() * 0.3, pts = [];
    for (let t = 0; t <= 6; t++) { const a = -0.85 + (1.6 * t) / 6, e = Math.sqrt(Math.max(0.15, 1 - ((a + 0.05) / 0.85) ** 2)); pts.push([j(a), j(1.25 + Math.sin(ph + t * 0.35) * 0.33 * e), j(Math.cos(ph + t * 0.35) * 0.27 * e)]); }
    branch(pts, 0.045 + R() * 0.02);
  }
  // neck down to the lowered head (grazing) and the head itself
  for (let k = 0; k < 7; k++) { const o = (R() - 0.5) * 0.18; branch([[0.6, j(1.45 + o), j(o)], [0.95, j(1.2 + o * 0.6), j(o * 0.8)], [1.18, j(0.85), j(o * 0.5)], [1.32, j(0.52), j(o * 0.4)], [1.38, j(0.32), j(o * 0.3)]], 0.04 + R() * 0.015); }
  for (const b of [-0.11, 0.11]) branch([[1.25, 0.62, b], [1.42, 0.3, b * 0.6]], 0.03); // ears / muzzle sticks
  // legs: front pair and back pair, a knee bend, a few strands each
  for (const [a0, kd] of [[0.5, 0.06], [-0.62, -0.08]]) for (const b of [-0.15, 0.15]) for (let k = 0; k < 3; k++) {
    branch([[j(a0), 1.1, j(b)], [j(a0 + kd), 0.55, j(b)], [j(a0 + 0.02), 0.0, j(b)]], 0.03 + R() * 0.015);
  }
  for (let k = 0; k < 4; k++) branch([[-0.85, j(1.4), j(0)], [-1.0, j(1.1), j(0)], [-1.05, j(0.72), j(0)]], 0.025); // tail
  // collider footprint (body box, top 1.7 s)
  const c = (a, b) => { const p = W(a, 0, b); return [p[0], p[2]]; };
  return [c(-1.1, -0.4), c(1.45, -0.4), c(1.45, 0.4), c(-1.1, 0.4)];
}

// ---------------------------------------------------------------- colliders
// square trunk collider per tree [[x, z, ...]] (module-height top): the shared walk-tree builder has no physics of its own
export const trunkSolids = (list, r = 0.3, top = 3.2) => list.map(([x, z]) => ({ poly: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], top, surface: 'wood' }));
// axis-aligned rectangle ring
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
