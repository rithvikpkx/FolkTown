// alt/dorms-sw helper central-c: shared pieces for Peirce Hall, Young Hall and Pao Hall (Memorial Mall south / Grant St).
// Lives in lib/ so the hotspot glob skips it. Builds on the dorms-sw kit (merged CBufs per material, vertex colours) and the
// central-a / central-b helpers; adds what those three buildings need: multi-pane white sashes, blind (bricked-in) window
// panels, louvre screens, pier-and-strip bays, black hoop bike racks, a fire hydrant, and tree-trunk colliders.
import { std } from './common.js';
import { canvasTex, fq, fBox, rBox, vCyl, tube, blob } from './alt-dorms-sw-kit.js';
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

// ---------------------------------------------------------------- colliders
// square trunk collider per tree [[x, z, ...]] (module-height top): the shared walk-tree builder has no physics of its own
export const trunkSolids = (list, r = 0.3, top = 3.2) => list.map(([x, z]) => ({ poly: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], top, surface: 'wood' }));
// axis-aligned rectangle ring
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
