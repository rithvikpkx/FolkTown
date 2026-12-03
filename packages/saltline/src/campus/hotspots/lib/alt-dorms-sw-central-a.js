// alt/dorms-sw helper central-a: shared pieces for Matthews, Stone and Peirce (1920s to 1950s red-brick halls on the
// west end of Memorial Mall). Clay-tile hip roofs around flat centres, limestone-trimmed punched windows, portals.
// Lives in lib/ so the hotspot glob skips it.
import { std } from './common.js';
import { CBuf, makeFace, fq, fBox, fRevS, fRevY, rBox, vCyl, tube, fillPoly, canvasTex, inset, rng } from './alt-dorms-sw-kit.js';

const CC = {};
const C = (k, f) => (CC[k] ??= f());

// red clay barrel ("mission") tile, 2.4 m wide x 2.4 m up-slope tile: 10 courses x 12 barrels, warm brown-red with weathering
export const tileTex = () => C('tile', () => canvasTex(512, 512, (g, w, h) => {
  const R = rng(31);
  g.fillStyle = '#6f3a2c'; g.fillRect(0, 0, w, h);
  const cols = 12, rows = 10, cw = w / cols, rh = h / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * cw, y = r * rh, v = 0.82 + R() * 0.3, dk = R() < 0.08 ? 0.75 : 1;
    const base = [138 * v * dk, 70 * v * dk, 50 * v * dk];
    const gr = g.createLinearGradient(x, 0, x + cw, 0);
    gr.addColorStop(0, `rgb(${base[0] * 0.55 | 0},${base[1] * 0.55 | 0},${base[2] * 0.55 | 0})`);
    gr.addColorStop(0.35, `rgb(${base[0] * 1.12 | 0},${base[1] * 1.1 | 0},${base[2] * 1.08 | 0})`);
    gr.addColorStop(0.7, `rgb(${base[0] | 0},${base[1] | 0},${base[2] | 0})`);
    gr.addColorStop(1, `rgb(${base[0] * 0.5 | 0},${base[1] * 0.5 | 0},${base[2] * 0.5 | 0})`);
    g.fillStyle = gr; g.fillRect(x + 1, y, cw - 2, rh - 3);
    g.fillStyle = 'rgba(20,10,8,.55)'; g.fillRect(x, y + rh - 4, cw, 4); // course shadow under each tile lip
    if (R() < 0.3) { g.fillStyle = `rgba(70,80,60,${0.1 + R() * 0.15})`; g.fillRect(x + 2, y + R() * rh * 0.6, cw - 4, rh * 0.3); } // lichen
  }
}));
// limestone-coloured standing-seam copper-free gutter / flashing use B.pre; copper-green ridge cap
export const PAL = { brickMH: [1.0, 0.86, 0.8], brickST: [0.98, 0.86, 0.8] };

export function addTile(K) {
  if (K.B.tile) return K.B.tile;
  const M = std({ map: tileTex(), roughness: 0.82, vertexColors: true });
  K.M.tile = M; K.B.tile = new CBuf(M); K.KB.tile = [1 / 2.4, 1 / 2.4];
  return K.B.tile;
}

// quad that faces up (or outward): flip winding if the computed normal points the wrong way
const qUp = (buf, a, b, c, d, uv, want = [0, 1, 0]) => {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0) buf.q(a, b, c, d, 1, 1, uv);
  else buf.q(d, c, b, a, 1, 1, uv && [uv[3], uv[2], uv[1], uv[0]]);
};

// hipped tile band around a flat centre: wall-top ring at yE (eave line), slopes run d inwards (mitred) up to y1, eaves
// overhang ov past the wall with a boxed soffit + fascia + gutter. Returns the inner (flat) ring.
export function hipBand(K, ring, yE, y1, d, { ov = 0.55, tile = addTile(K), soffit = K.B.wfr, sk = 0.9, fascia = K.B.wfr, flat = K.B.roof, cap = true, gutter = true, gut = K.B.copper || K.B.wfr } = {}) {
  const B = K.B, slope = (y1 - yE) / d, inner = inset(ring, d), outer = inset(ring, -ov), n = ring.length, yO = yE - ov * slope;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, p = outer[i], q = outer[j], pi = inner[i], qi = inner[j];
    const ux = q[0] - p[0], uz = q[1] - p[1], L = Math.hypot(ux, uz), u = [ux / L, uz / L];
    const sl = Math.hypot(d + ov, y1 - yO), spi = (pi[0] - p[0]) * u[0] + (pi[1] - p[1]) * u[1], sqi = (qi[0] - p[0]) * u[0] + (qi[1] - p[1]) * u[1];
    const k = 1 / 2.4, nrm = [-u[1], 0, u[0]]; // outward is unknown here; want "up" is enough
    qUp(tile, [p[0], yO, p[1]], [q[0], yO, q[1]], [qi[0], y1, qi[1]], [pi[0], y1, pi[1]], [[0, 0], [L * k, 0], [sqi * k, sl * k], [spi * k, sl * k]]);
    // soffit (faces down) from the wall line out to the eave, at the eave underside
    const a = ring[i], b = ring[j], Lw = Math.hypot(b[0] - a[0], b[1] - a[1]), wu = [(b[0] - a[0]) / Lw, (b[1] - a[1]) / Lw];
    const sp = ((p[0] - a[0]) * wu[0] + (p[1] - a[1]) * wu[1]) / sk, sq = ((q[0] - a[0]) * wu[0] + (q[1] - a[1]) * wu[1]) / sk;
    qUp(soffit, [a[0], yO - 0.18, a[1]], [b[0], yO - 0.18, b[1]], [q[0], yO - 0.18, q[1]], [p[0], yO - 0.18, p[1]], [[0, 0], [Lw / sk, 0], [sq, 1], [sp, 1]], [0, -1, 0]);
    // fascia board + half-round gutter
    const f = makeFace(p, q, outer);
    fq(fascia, f, 0, yO - 0.2, f.L, yO + 0.04, 0.01, 1, 1);
    if (gutter) { const g0 = f.P(0, yO - 0.02, 0.1), g1 = f.P(f.L, yO - 0.02, 0.1); tube(gut, g0, g1, 0.07, 6); }
    // hip ridge cap from the eave corner to the inner corner
    if (cap) tube(tile, [p[0], yO + 0.08, p[1]], [pi[0], y1 + 0.08, pi[1]], 0.13, 6);
    void nrm;
  }
  if (flat) fillPoly(flat, inner, y1 - 0.02, 0.3);
  // short curb where the slopes meet the flat membrane
  for (let i = 0; i < n; i++) { const f = makeFace(inner[i], inner[(i + 1) % n], inner); fq(B.pre, f, 0, y1 - 0.02, f.L, y1 + 0.18, 0.02, 1 / 3, 1); fRevY(B.pre, f, 0, f.L, y1 + 0.18, 0.02, -0.25); }
  return inner;
}

// limestone course: slab band proud of the wall face (o0..o1) between y0..y1 along a face span
export const course = (K, f, s0, s1, y0, y1, pr = 0.06, buf = K.B.lime) => fBox(buf, f, s0 - pr, s1 + pr, -0.02, pr, y0, y1, 1 / 2.5);

// punched window bay grid on one face: centres xs, rows [[y0,y1,{opts}]...], width w; returns holes; calls K.window per hole
export function bayGrid(xs, rows, w) {
  const holes = [];
  for (const c of xs) for (const r of rows) holes.push([c - w / 2, r[0], c + w / 2, r[1], r[2] || {}]);
  return holes;
}

// double-hung / multi-pane window detail on top of K.window: muntin grid nx x ny per sash, meeting rail at mid
export function sashes(K, f, s0, y0, s1, y1, { dep = 0.16, nx = 2, ny = 2, buf = K.B.wfr, meet = true } = {}) {
  const o = -dep + 0.04, ym = (y0 + y1) / 2;
  if (meet) fBox(buf, f, s0, s1, o - 0.01, o + 0.03, ym - 0.035, ym + 0.035, 1);
  for (const [a, b] of meet ? [[y0, ym], [ym, y1]] : [[y0, y1]]) {
    for (let i = 1; i < nx; i++) { const s = s0 + ((s1 - s0) * i) / nx; fq(buf, f, s - 0.015, a, s + 0.015, b, o + 0.01); }
    for (let j = 1; j < ny; j++) { const y = a + ((b - a) * j) / ny; fq(buf, f, s0, y - 0.015, s1, y + 0.015, o + 0.01); }
  }
}

// projecting limestone door surround (pilasters + entablature) around an opening s0..s1 x 0..yt on face f
export function surround(K, f, s0, s1, yt, { pw = 0.4, pr = 0.18, ent = 0.6, buf = K.B.lime, pedi = false } = {}) {
  fBox(buf, f, s0 - pw, s0, -0.02, pr, 0, yt, 1 / 2.5);
  fBox(buf, f, s1, s1 + pw, -0.02, pr, 0, yt, 1 / 2.5);
  fBox(buf, f, s0 - pw - 0.1, s1 + pw + 0.1, -0.02, pr + 0.06, yt, yt + ent, 1 / 2.5);
  fBox(buf, f, s0 - pw - 0.18, s1 + pw + 0.18, -0.02, pr + 0.14, yt + ent, yt + ent + 0.14, 1 / 2.5);
  if (pedi) { const a = f.P(s0 - pw - 0.18, yt + ent + 0.14, pr + 0.1), b = f.P(s1 + pw + 0.18, yt + ent + 0.14, pr + 0.1), c = f.P((s0 + s1) / 2, yt + ent + 0.14 + (s1 - s0 + 2 * pw) * 0.22, pr + 0.1);
    buf.tri(a, b, c, [0, 0], [1, 0], [0.5, 0.4]); }
}

// paired wood/bronze entrance doors with glass lites and a transom, recessed dep into an opening s0..s1 x 0..yt
export function doors(K, f, s0, s1, yt, { dep = 0.35, door = K.B.frame, transom = 0.7, rev = K.B.lime, n = 2 } = {}) {
  const B = K.B, o = -dep, yd = yt - transom;
  K.reveals(rev, f, s0, 0.02, s1, yt, dep);
  const w = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const a = s0 + i * w, b = a + w;
    fq(door, f, a, 0.02, b, yd, o, 1, 1);
    K.glassQ(f, a + 0.14, 0.95, b - 0.14, yd - 0.15, o + 0.012, 5);
    fBox(B.steel, f, (i ? a + 0.12 : b - 0.18), (i ? a + 0.18 : b - 0.12), o, o + 0.08, 0.9, 1.25, 1);
  }
  fq(door, f, s0, yd, s1, yd + 0.1, o + 0.02, 1, 1);
  if (transom > 0.2) { K.glassQ(f, s0 + 0.05, yd + 0.1, s1 - 0.05, yt - 0.05, o, 2); for (let i = 1; i < 3; i++) { const s = s0 + ((s1 - s0) * i) / 3; fq(door, f, s - 0.02, yd + 0.1, s + 0.02, yt, o + 0.01); } }
  B.ifloor.q(f.P(s0, 0.02, 0), f.P(s1, 0.02, 0), f.P(s1, 0.02, o), f.P(s0, 0.02, o), 0.5, 0.5);
}

// brick chimney / roof vent stack
export const stack = (K, x, z, hx, hz, y0, y1, buf = K.B.brick) => { rBox(buf, x, z, hx, hz, 0, y0, y1, 1 / 1.02); rBox(K.B.lime, x, z, hx + 0.08, hz + 0.08, 0, y1, y1 + 0.18, 1); };

// mushroom roof vent / goose-neck
export const vent = (K, x, z, y, r = 0.25) => { vCyl(K.B.metal, x, z, r * 0.5, y, y + 0.6, 8); vCyl(K.B.metal, x, z, r, y + 0.6, y + 0.8, 10, undefined, r * 0.3); };

// ---------------------------------------------------------------- extra materials (canvas)
// extra CBuf material registered in K.B so K.finish merges it; k = [ku, kv] metre scale for kOf
export function addMat(K, key, mat, k) { if (K.B[key]) return K.B[key]; mat.vertexColors = true; K.M[key] = mat; K.B[key] = new CBuf(mat); if (k) K.KB[key] = k; return K.B[key]; }

// Matthews' coffered eave soffit (photo: dark-stained rafter tails ~0.9 m apart, ochre panels with a dark diamond
// in a square on the outer row, a plain yellow strip by the wall). u = one rafter bay, v 0 (wall) .. 1 (eave lip)
export const cofferTex = () => C('coffer', () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#4a3326'; g.fillRect(0, 0, w, h); // rafters + frame
  const rw = 40;
  // inner strip (near wall): v 0 .. 0.32 -> canvas bottom
  g.fillStyle = '#d8c070'; g.fillRect(rw, h * 0.7, w - rw - 6, h * 0.24);
  // outer coffer row v 0.4 .. 0.95
  g.fillStyle = '#c9a85a'; g.fillRect(rw, h * 0.06, w - rw - 6, h * 0.56);
  g.strokeStyle = '#5a3a28'; g.lineWidth = 9; g.strokeRect(rw + 22, h * 0.12, w - rw - 50, h * 0.44);
  const cx = rw + (w - rw - 6) / 2, cy = h * 0.34, r = h * 0.17;
  g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r * 1.15, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r * 1.15, cy); g.closePath(); g.lineWidth = 8; g.stroke();
  g.fillStyle = '#e2cf86'; g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(rw, h * 0.62, w - rw - 6, 6); g.fillRect(0, 0, 8, h);
}));
// black iron diamond-lattice door leaf over dark glass (Matthews portico doors), one leaf per texture
export const latticeDoorTex = () => C('latdoor', () => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#1b1d1f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2c3238'; g.fillRect(12, 14, w - 24, h - 28);
  g.strokeStyle = '#0d0e0f'; g.lineWidth = 4;
  for (let k = -h; k < h + w; k += 22) { g.beginPath(); g.moveTo(12, k); g.lineTo(w - 12, k + (w - 24)); g.stroke(); g.beginPath(); g.moveTo(w - 12, k); g.lineTo(12, k + (w - 24)); g.stroke(); }
  g.fillStyle = '#111'; g.fillRect(0, h * 0.47, w, 10); g.strokeStyle = '#000'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
}));
// decorated limestone frieze (Matthews belt course): running guilloche / rosettes, carved shadows
export const friezeTex = () => C('frieze', () => canvasTex(512, 64, (g, w, h) => {
  g.fillStyle = '#d9d2c0'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(80,70,55,.35)'; g.fillRect(0, 6, w, 3); g.fillRect(0, h - 10, w, 3);
  g.strokeStyle = 'rgba(70,60,45,.45)'; g.lineWidth = 3;
  for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, h / 2, 10, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 8, h / 2 - 14, x + 16, h / 2); g.quadraticCurveTo(x + 24, h / 2 + 14, x + 32, h / 2); g.stroke(); }
}));
// far facade: one tile = one window bay x the full wall height H. rows [[y0, y1]] (m), ww window width (m), bands
// [[y0, y1, colour]] (m); win colour; stoneBase y (m)
export function farBayTex(key, { wall, win = '#39424a', bay, H, ww, rows, bands = [], frame = '#8c8576' }) {
  return C('farbay-' + key, () => canvasTex(128, 256, (g, w, h) => {
    const X = (m) => (m / bay) * w, Y = (m) => h - (m / H) * h;
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (const [y0, y1, c] of bands) { g.fillStyle = c; g.fillRect(0, Y(y1), w, Y(y0) - Y(y1)); }
    for (const [y0, y1] of rows) { g.fillStyle = frame; g.fillRect(X(bay / 2 - ww / 2) - 2, Y(y1) - 2, X(ww) + 4, Y(y0) - Y(y1) + 4); g.fillStyle = win; g.fillRect(X(bay / 2 - ww / 2), Y(y1), X(ww), Y(y0) - Y(y1)); }
  }));
}
// far quad on a face spanning s0..s1 x 0..H, tiled so bay centres fall on c0 + k * bay
export function farBays(K, key, spec, f, s0, s1, c0, o = 0.02, y0 = 0) {
  const buf = K.farMat('fb-' + key, std({ map: farBayTex(key, spec), roughness: 0.9 })), u = (s) => (s - c0) / spec.bay + 0.5;
  buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, spec.H, o), f.P(s0, spec.H, o), 1, 1, [[u(s0), y0 / spec.H], [u(s1), y0 / spec.H], [u(s1), 1], [u(s0), 1]]);
}
// far hip roof: slopes + flat (no eaves)
export function farHip(K, ring, yE, y1, d, ov = 0.5, col = '#7a4234') {
  const buf = K.farMat('fhip', std({ color: col, roughness: 0.9 })), flat = K.farMat('roof', K.M.roof), slope = (y1 - yE) / d;
  const inner = inset(ring, d), outer = inset(ring, -ov), yO = yE - ov * slope;
  for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; qUp(buf, [outer[i][0], yO, outer[i][1]], [outer[j][0], yO, outer[j][1]], [inner[j][0], y1, inner[j][1]], [inner[i][0], y1, inner[i][1]], null); }
  fillPoly(flat, inner, y1, 0.3);
}

// round-headed window (arch) in a wall hole s0..s1 x y0..ys+r: glass + frame in the opening, brick spandrels filling the
// corners of the rectangular hole, segmented reveal round the arch. Hole must be [s0, y0, s1, ys + (s1 - s0) / 2].
export function archWindow(K, f, s0, s1, y0, ys, { dep = 0.2, rev = K.B.brick, fr = K.B.wfr, n = 10, nm = 2, keystone = K.B.lime } = {}) {
  const r = (s1 - s0) / 2, sc = s0 + r, o = -dep, top = ys + r;
  K.reveals(rev, f, s0, y0, s1, ys, dep); // straight jambs + sill (top reveal hidden behind the arch)
  K.glassQ(f, s0, y0, s1, ys, o, 3);
  const pts = Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI - (Math.PI * i) / n; return [sc + Math.cos(a) * r, ys + Math.sin(a) * r]; });
  const G = K.B.glass;
  for (let i = 0; i < n; i++) {
    const [sa, ya] = pts[i], [sb, yb] = pts[i + 1];
    // (the arc runs clockwise in (s, y), so every piece is wound b -> a to face out of the wall / into the opening)
    G.tri(f.P(sc, ys, o), f.P(sb, yb, o), f.P(sa, ya, o), [0.55, 0.05], [0.6, 0.45], [0.5, 0.45]);
    // brick spandrel between the arch and the hole's rectangle corner (fan from the corner)
    const cs = sa < sc ? s0 : s1, kb = 1 / 1.02;
    rev.tri(f.P(sa, ya, 0), f.P(sb, yb, 0), f.P(cs, top, 0), [sa * kb, ya * kb], [sb * kb, yb * kb], [cs * kb, top * kb]);
    // reveal strip round the arch
    rev.q(f.P(sb, yb, 0), f.P(sa, ya, 0), f.P(sa, ya, o), f.P(sb, yb, o), 1, 1);
    // frame on the arch
    fr.q(f.P(sc + (sa - sc) * 0.95, ys + (ya - ys) * 0.95, o + 0.03), f.P(sc + (sb - sc) * 0.95, ys + (yb - ys) * 0.95, o + 0.03), f.P(sb, yb, o + 0.03), f.P(sa, ya, o + 0.03), 1, 1);
  }
  // frame + mullions + transom at the spring line
  const t = 0.06;
  fq(fr, f, s0, y0, s1, y0 + t, o + 0.03); fq(fr, f, s0, y0, s0 + t, ys, o + 0.03); fq(fr, f, s1 - t, y0, s1, ys, o + 0.03); fq(fr, f, s0, ys - 0.04, s1, ys + 0.04, o + 0.035);
  for (let i = 1; i <= nm; i++) { const s = s0 + ((s1 - s0) * i) / (nm + 1); fq(fr, f, s - 0.03, y0, s + 0.03, ys + Math.sqrt(Math.max(0, r * r - (s - sc) ** 2)), o + 0.035); }
  for (let y = y0 + 1.2; y < ys - 0.4; y += 1.2) fq(fr, f, s0, y - 0.025, s1, y + 0.025, o + 0.035);
  if (keystone) fBox(keystone, f, sc - 0.22, sc + 0.22, -0.02, 0.08, top - 0.15, top + 0.45, 1 / 2.5);
  fBox(K.B.lime, f, s0 - 0.08, s1 + 0.08, -0.02, 0.07, y0 - 0.12, y0, 1 / 2.5);
}

// wall-mounted carriage lantern
// Stone Hall entrance spandrel: ribbed (fluted) clear-anodised aluminium panel with a zigzag moulding along its foot
// (archive photo). One texture = one panel; v 0 = foot.
export const flutedTex = () => C('fluted', () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#c9ccc9'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#8e9290'); gr.addColorStop(0.45, '#f0f2f0'); gr.addColorStop(1, '#a3a7a5'); g.fillStyle = gr; g.fillRect(x, 0, 16, h * 0.8); }
  g.fillStyle = '#d6d8d4'; g.fillRect(0, h * 0.8, w, h * 0.2);
  g.strokeStyle = '#6d716f'; g.lineWidth = 6; g.beginPath();
  for (let x = 0, k = 0; x <= w; x += 32, k++) { const y = h * (k % 2 ? 0.84 : 0.94); if (!k) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
}));
// 1950s aluminium window: one big fixed upper light over a row of n hopper lights (lower fraction hop), clear-anodised
export function alumWin(K, f, s0, y0, s1, y1, { hop = 0.3, n = 2, dep = 0.12, rev = K.B.lime, fr = K.B.alum, sill = null } = {}) {
  const tr = y0 + (y1 - y0) * hop, o = -dep;
  K.window(f, s0, y0, s1, y1, { dep, rev, fr, tr, sill });
  for (let i = 1; i < n; i++) { const s = s0 + ((s1 - s0) * i) / n; fq(fr, f, s - 0.025, y0, s + 0.025, tr, o + 0.035); }
}

// wall-mounted carriage lantern
export function lantern(K, f, s, y, o = 0.1) {
  const p = f.P(s, y, o + 0.18), q = f.P(s, y + 0.25, o);
  tube(K.B.black, q, [p[0], y + 0.25, p[2]], 0.02, 5);
  vCyl(K.B.black, p[0], p[2], 0.13, y - 0.35, y - 0.3, 6); vCyl(K.B.lamp, p[0], p[2], 0.1, y - 0.3, y + 0.08, 6); vCyl(K.B.black, p[0], p[2], 0.16, y + 0.08, y + 0.2, 6, undefined, 0.03);
}
// copper downspout (green patina) down a face from y1 to 0, with a leader head
export function downspout(K, f, s, y1, o = 0.12, buf) { const b = buf || K.B.copper || K.B.dark; const a = f.P(s, y1, o), c = f.P(s, 0.15, o); tube(b, a, c, 0.06, 6); fBox(b, f, s - 0.18, s + 0.18, 0.02, o + 0.12, y1 - 0.45, y1 - 0.1, 1); }
// black iron fence: posts with ball finials every sp m, two rails (photo: Matthews entrance walk)
export function ironFence(K, pts, { h = 1.05, sp = 2.4 } = {}) {
  const B = K.B;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / sp));
    for (const y of [0.35, h - 0.12]) tube(B.black, [x0, y, z0], [x1, y, z1], 0.025, 5);
    for (let k = 0; k <= n; k++) { if (i > 0 && k === 0) continue; const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n; vCyl(B.black, x, z, 0.045, 0, h, 6); vCyl(B.black, x, z, 0.07, h, h + 0.12, 6, undefined, 0.02); }
  }
}
// clip a polyline to an axis-aligned rect (segment clipping, keeps partial segments); returns list of runs
export function clipLine(pts, x0, z0, x1, z1) {
  const runs = []; let cur = [];
  const inside = ([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  for (let i = 0; i + 1 < pts.length; i++) {
    let [ax, az] = pts[i], [bx, bz] = pts[i + 1], t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    let ok = true;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
      if (Math.abs(p) < 1e-9) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p; if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (!ok) { if (cur.length > 1) runs.push(cur); cur = []; continue; }
    const A = [ax + dx * t0, az + dz * t0], Bp = [ax + dx * t1, az + dz * t1];
    if (!cur.length || t0 > 1e-6) { if (cur.length > 1) runs.push(cur); cur = [A]; }
    cur.push(Bp);
    if (t1 < 1 - 1e-6) { runs.push(cur); cur = []; }
  }
  if (cur.length > 1) runs.push(cur);
  void inside;
  return runs;
}

export { fq, fBox, fRevS, fRevY, makeFace, rBox, vCyl, tube, fillPoly, inset };
