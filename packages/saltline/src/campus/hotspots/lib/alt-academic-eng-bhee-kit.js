// academic-eng (bhee / msee / wang) shared helpers: mall-grid frame, canvas brick/limestone/tile/copper textures, multi-pane
// steel windows, hip-on-flat roof frustums, walls with holes, Purdue lamp posts, bikes, shrubs. Lives in lib/ (not globbed).
import { Color, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Buf, std, rng, fillPoly, ribbon } from './common.js';
import { canvasTex, sharedTex, makeFace, fq, fRevS, fRevY, fBox, xBox, tube, vCyl, blob } from './g7-extras-kit.js';

// the diagonal Purdue Mall grid: a = metres along NE (V), b = metres along SE (U)
const TH = (50.6 * Math.PI) / 180;
export const U = [Math.cos(TH), Math.sin(TH)], V = [Math.sin(TH), -Math.cos(TH)];
export const frame = (O) => {
  const P = (a, b) => [O[0] + a * V[0] + b * U[0], O[1] + a * V[1] + b * U[1]];
  const rect = (a0, a1, b0, b1) => [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)];
  return { O, P, rect, poly: (pts) => pts.map(([a, b]) => P(a, b)) };
};
// face along local (a0,b0)->(a1,b1), outward away from local ring `lring` (in the same frame)
export const lface = (fr, a0, b0, a1, b1, ring) => makeFace(fr.P(a0, b0), fr.P(a1, b1), ring);

// ---------------------------------------------------------------- textures
function noise(g, w, h, R, n, rgbaFn) { for (let i = 0; i < n; i++) { g.fillStyle = rgbaFn(R()); g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 2); } }
/** Flemish bond (stretcher + dark header per unit), tile 1.22 x 1.22 m: 4 units x 18 courses. palette: base, headers */
export function brickTex({ seed = 3, flemish = true, base = [138, 60, 42], vary = 26, head = [82, 40, 34], mortar = '#a9a196', units = 4, courses = 18 } = {}) {
  const S = 1024, R = rng(seed);
  const col = canvasTex(S, S, (g) => {
    g.fillStyle = mortar; g.fillRect(0, 0, S, S); noise(g, S, S, R, 4000, (v) => `rgba(${v < 0.5 ? 0 : 255},${v < 0.5 ? 0 : 255},${v < 0.5 ? 0 : 255},.06)`);
    const uw = S / units, ch = S / courses, j = 7;
    for (let r = 0; r < courses; r++) {
      const off = r % 2 ? uw * (flemish ? 0.5 : 0.5) : 0, y = r * ch;
      for (let k = -1; k <= units; k++) {
        const pieces = flemish ? [[0, 0.665, 0], [0.665, 1, 1]] : [[0, 1, 0]];
        for (const [p0, p1, hd] of pieces) {
          const x0 = off + (k + p0) * uw, x1 = off + (k + p1) * uw, q = R(), f = R();
          let c = hd ? head.map((v) => v + (q - 0.5) * 18) : base.map((v, i) => v + (q - 0.5) * vary * (i ? 0.7 : 1));
          if (!hd && f < 0.1) c = c.map((v) => v * 0.72); else if (!hd && f > 0.93) c = c.map((v, i) => v * (i ? 1.12 : 1.2));
          if (hd && f < 0.25) c = c.map((v) => v * 0.8);
          g.fillStyle = `rgb(${c.map((v) => Math.max(0, Math.min(255, v | 0))).join(',')})`; g.fillRect(x0 + j / 2, y + j / 2, x1 - x0 - j, ch - j);
          g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x0 + j / 2, y + ch - j / 2 - 3, x1 - x0 - j, 3);
          g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x0 + j / 2, y + j / 2, x1 - x0 - j, 2);
          for (let s = 0; s < 6; s++) { g.fillStyle = `rgba(${R() < 0.5 ? '30,15,10' : '200,140,110'},.12)`; g.fillRect(x0 + j / 2 + R() * (x1 - x0 - j - 4), y + j / 2 + R() * (ch - j - 3), 2 + R() * 4, 2); }
        }
      }
    }
  });
  // world: the normal map depends only on bond, units and courses (no rng), so identical ones are shared (bhee + the Lynn wings)
  const nrm = sharedTex(`bhee-kit:brickNrm:${flemish}:${units}:${courses}`, () => canvasTex(S, S, (g) => {
    g.fillStyle = 'rgb(128,128,235)'; g.fillRect(0, 0, S, S);
    const uw = S / units, ch = S / courses, j = 7;
    for (let r = 0; r < courses; r++) {
      const off = r % 2 ? uw * 0.5 : 0, y = r * ch;
      for (let k = -1; k <= units; k++) {
        const pieces = flemish ? [[0, 0.665], [0.665, 1]] : [[0, 1]];
        for (const [p0, p1] of pieces) {
          const x0 = off + (k + p0) * uw + j / 2, x1 = off + (k + p1) * uw - j / 2, y0 = y + j / 2, y1 = y + ch - j / 2;
          g.fillStyle = 'rgb(128,128,255)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
          g.fillStyle = 'rgb(128,190,215)'; g.fillRect(x0, y0, x1 - x0, 3); g.fillStyle = 'rgb(128,66,215)'; g.fillRect(x0, y1 - 3, x1 - x0, 3);
          g.fillStyle = 'rgb(66,128,215)'; g.fillRect(x0, y0, 3, y1 - y0); g.fillStyle = 'rgb(190,128,215)'; g.fillRect(x1 - 3, y0, 3, y1 - y0);
        }
      }
    }
  }, { srgb: false }));
  return { col, nrm, tile: 1.22 };
}
/** dressed limestone / cast stone, tile 1.5 m, faint block joints (blockW x blockH m) */
export function stoneTex({ seed = 5, base = [212, 204, 186], blockW = 1.5, blockH = 0.75, joints = true } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(seed); g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { const v = R(); g.fillStyle = v < 0.5 ? 'rgba(90,80,60,.07)' : 'rgba(255,255,250,.08)'; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(80,72,60,.05)'; g.fillRect(R() * w, R() * h, 30 + R() * 80, 8 + R() * 30); }
    if (joints) { g.fillStyle = 'rgba(70,64,56,.35)'; const nh = Math.round(1.5 / blockH), nw = Math.round(1.5 / blockW); for (let r = 0; r < nh; r++) { g.fillRect(0, (r * h) / nh, w, 2); for (let k = 0; k < nw; k++) g.fillRect(((k + (r % 2) * 0.5) * w) / nw, (r * h) / nh, 2, h / nh); } }
  });
}
/** red clay barrel tile, tile 1.0 x 1.0 m (4 barrels x 3 courses) */
export function tileTex({ seed = 9, base = [150, 74, 52] } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(seed); g.fillStyle = '#4a2418'; g.fillRect(0, 0, w, h);
    const bw = w / 4, ch = h / 3;
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
      const q = R(), c = base.map((v) => v * (0.82 + q * 0.3) | 0), x = k * bw, y = r * ch;
      const gr = g.createLinearGradient(x, 0, x + bw, 0);
      gr.addColorStop(0, `rgb(${c.map((v) => v * 0.55 | 0)})`); gr.addColorStop(0.45, `rgb(${c.map((v) => Math.min(255, v * 1.12) | 0)})`); gr.addColorStop(1, `rgb(${c.map((v) => v * 0.5 | 0)})`);
      g.fillStyle = gr; g.fillRect(x + 2, y + 2, bw - 4, ch - 4);
      g.fillStyle = 'rgba(20,8,4,.45)'; g.fillRect(x + 2, y + ch - 10, bw - 4, 8);
      for (let s = 0; s < 18; s++) { g.fillStyle = R() < 0.5 ? 'rgba(40,20,10,.18)' : 'rgba(120,110,90,.16)'; g.fillRect(x + R() * bw, y + R() * ch, 2 + R() * 5, 2 + R() * 5); }
    }
  });
}
/** aged copper / dark-green painted sheet metal, optional dentils (tile 1 m) */
export function copperTex({ seed = 11, dentil = false } = {}) {
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(seed); g.fillStyle = '#3e5249'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = R(); g.fillStyle = v < 0.5 ? 'rgba(20,30,26,.2)' : 'rgba(110,150,130,.14)'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 3 + R() * 9); }
    if (dentil) for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(10,16,14,.55)'; g.fillRect(k * 51 + 30, 0, 20, h * 0.72); g.fillStyle = 'rgba(150,180,160,.12)'; g.fillRect(k * 51 + 4, 0, 4, h * 0.72); }
  });
}
/** text texture: transparent canvas with letters; incised = dark letters with a light lower-right lip */
export function textTex(text, { w = 4096, h = 256, font = '400 150px "Times New Roman", Georgia, serif', spacing = 60, incised = true, color = '#ffffff' } = {}) {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h); g.font = font; g.textBaseline = 'middle';
    const chars = [...text], widths = chars.map((c) => g.measureText(c).width + spacing), tot = widths.reduce((a, b) => a + b, 0) - spacing;
    const k = Math.min(1, (w * 0.98) / tot); let x = (w - tot * k) / 2;
    g.save(); g.translate(0, h / 2); g.scale(k, 1); x /= k;
    for (let i = 0; i < chars.length; i++) {
      if (incised) { g.fillStyle = 'rgba(255,250,235,.85)'; g.fillText(chars[i], x + 3, 3); g.fillStyle = 'rgba(64,58,50,.95)'; g.fillText(chars[i], x, 0); }
      else { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(chars[i], x + 4, 4); g.fillStyle = color; g.fillText(chars[i], x, 0); }
      x += widths[i];
    }
    g.restore();
  }, { repeat: false });
}
/** far LOD façade: one bay x one storey (uv = s/bay, y/storey): wall colour + dark window + light band */
export function farTex({ wall = '#8a4334', win = '#2c3238', band = '#cfc6b2', bay = 3.45, storey = 3.9, ww = 1.7, wh = 2.6, sill = 0.8, bandH = 0 } = {}) {
  const s = 32;
  return canvasTex(Math.round(bay * s), Math.round(storey * s), (g, w, h) => {
    const R = rng(4); g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.05)'; g.fillRect(R() * w, R() * h, 3, 1); }
    if (bandH) { g.fillStyle = band; g.fillRect(0, h - bandH * s, w, bandH * s); }
    if (ww > 0) { const x = ((bay - ww) / 2) * s, y = h - (sill + wh) * s; g.fillStyle = band; g.fillRect(x - 2, y + wh * s, ww * s + 4, 3); g.fillStyle = win; g.fillRect(x, y, ww * s, wh * s); }
  });
}

// ---------------------------------------------------------------- geometry helpers
/** wall with rectangular holes [s0,y0,s1,y1] in face f at offset o, uv scaled k=[ku,kv,v0] */
export function holey(buf, f, s0, s1, y0, y1, holes, k, o = 0) {
  const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
  const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
  const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) {
    // merge vertical runs of solid cells into one quad
    let j0 = -1;
    for (let j = 0; j + 1 <= ys.length; j++) {
      const solid = j + 1 < ys.length && !hs.some((h) => { const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; return cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3]; });
      if (solid && j0 < 0) j0 = j;
      if (!solid && j0 >= 0) { fq(buf, f, xs[i], ys[j0], xs[i + 1], ys[j], o, k[0], k[1], k[2] || 0); j0 = -1; }
    }
  }
}
/** recessed opening reveals */
export function reveals(buf, f, s0, y0, s1, y1, dep, o = 0, k = 1) { fRevS(buf, f, s0, y0, y1, o, o - dep, k); fRevS(buf, f, s1, y0, y1, o, o - dep, k); fRevY(buf, f, s0, s1, y0, o, o - dep, k); fRevY(buf, f, s0, s1, y1, o, o - dep, k); }
/** multi-pane steel window (cols x rows lights) recessed dep into the wall; B: {glass, frame, rev, sill?, louvre?} */
export function steelWindow(B, f, s0, s1, y0, y1, { cols = 3, rows = 4, dep = 0.2, sill = 0.1, bar = 0.035, edge = 0.06, louvre = 0, revK = 1 } = {}) {
  reveals(B.rev, f, s0, y0, s1, y1, dep, 0, revK);
  const o = -dep;
  fq(B.glass, f, s0, y0, s1, y1, o);
  const ob = o + 0.03;
  fq(B.frame, f, s0, y0, s1, y0 + edge, ob); fq(B.frame, f, s0, y1 - edge, s1, y1, ob);
  fq(B.frame, f, s0, y0, s0 + edge, y1, ob); fq(B.frame, f, s1 - edge, y0, s1, y1, ob);
  for (let c = 1; c < cols; c++) { const s = s0 + ((s1 - s0) * c) / cols; fq(B.frame, f, s - bar / 2, y0, s + bar / 2, y1, ob + 0.005); }
  for (let r = 1; r < rows; r++) { const y = y0 + ((y1 - y0) * r) / rows; fq(B.frame, f, s0, y - bar / 2, s1, y + bar / 2, ob + 0.006); }
  if (louvre && B.louvre) { const c = louvre - 1, sa = s0 + ((s1 - s0) * c) / cols, sb = s0 + ((s1 - s0) * (c + 1)) / cols, ya = y1 - (y1 - y0) / rows; fq(B.louvre, f, sa + 0.02, ya + 0.02, sb - 0.02, y1 - edge, ob + 0.01, 1 / (sb - sa), 1 / (y1 - edge - ya), ya); } // window AC unit in the top light
  if (sill && B.sill) fBox(B.sill, f, s0 - 0.06, s1 + 0.06, -0.02, 0.06, y0 - sill, y0, 1 / 1.5);
}
/** hip-on-flat roof frustum over local rect (expanded by over at eave y0), pitch (rad), capped at y1; tiles on slopes, flat top */
export function hipRoof(Bt, Bf, fr, a0, a1, b0, b1, y0, y1, { over = 0.7, pitch = 0.46, ku = 1, soffit } = {}) {
  a0 -= over; a1 += over; b0 -= over; b1 += over;
  const run = (y1 - y0) / Math.tan(pitch), e = Math.min(run, (a1 - a0) / 2 - 0.05, (b1 - b0) / 2 - 0.05), top = y0 + e * Math.tan(pitch);
  const lo = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], hi = [[a0 + e, b0 + e], [a1 - e, b0 + e], [a1 - e, b1 - e], [a0 + e, b1 - e]];
  const W = (p, y) => { const q = fr.P(p[0], p[1]); return [q[0], y, q[1]]; };
  const slope = Math.hypot(e, top - y0);
  for (let i = 0; i < 4; i++) {
    const A = lo[i], Bq = lo[(i + 1) % 4], C = hi[(i + 1) % 4], D = hi[i], L = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]);
    // trapezoid: uv u along eave (m), v up slope (m)
    const d0 = 0, d1 = e; // inset of C,D along the eave from A
    Bt.q(W(A, y0), W(Bq, y0), W(C, top), W(D, top), 1, 1, [[0, 0], [L * ku, 0], [(L - d1) * ku, slope * ku], [(d0 + e) * ku, slope * ku]]);
  }
  if (Bf) Bf.q(W(hi[0], top), W(hi[1], top), W(hi[2], top), W(hi[3], top), 0.25, 0.25);
  // underside (soffit) at eave level
  if (soffit) soffit.q(W(lo[0], y0), W(lo[3], y0), W(lo[2], y0), W(lo[1], y0), 0.5, 0.5);
  return { top, e, hi: hi.map((p) => fr.P(p[0], p[1])) };
}
/** flat roof membrane + parapet over a local polygon (world ring), coping in buf cope */
export function flatRoof(Bm, Bc, ring, y, par = 0.6, cope = 0.3) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const f = makeFace(a, b, ring);
    if (par > 0) { fq(Bc, f, 0, y, f.L, y + par, 0, 1, 1); fq(Bc, f, 0, y, f.L, y + par, -cope, 1, 1); fRevY(Bc, f, 0, f.L, y + par, 0, -cope); }
  }
}

// ---------------------------------------------------------------- site props
/** Purdue black lamp post with lantern head */
export function lampPost(B, x, z, h = 3.6) {
  vCyl(B.black, x, z, 0.16, 0, 0.45, 8); vCyl(B.black, x, z, 0.065, 0.45, h - 0.5, 8);
  vCyl(B.black, x, z, 0.13, h - 0.5, h - 0.42, 8);
  vCyl(B.lamp, x, z, 0.12, h - 0.42, h - 0.02, 8, undefined, 0.17);
  vCyl(B.black, x, z, 0.2, h - 0.02, h + 0.04, 8); vCyl(B.black, x, z, 0.18, h + 0.04, h + 0.22, 8, undefined, 0.03);
}
/** short bollard light */
export function bollard(B, x, z, h = 0.95) { vCyl(B.black, x, z, 0.09, 0, h, 8); vCyl(B.lamp, x, z, 0.075, h - 0.22, h - 0.05, 8); }
/** bicycle (wheels + frame) at x,z heading yaw */
export function bike(B, x, z, yaw, col) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, y) => [x + c * u, y, z + s * u];
  for (const u of [-0.52, 0.52]) for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2, r = 0.34; tube(B.black, P(u + Math.cos(a0) * r, 0.34 + Math.sin(a0) * r), P(u + Math.cos(a1) * r, 0.34 + Math.sin(a1) * r), 0.022, 3); }
  for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [0.4, 0.78]], [[-0.05, 0.36], [-0.18, 0.84]], [[-0.18, 0.84], [0.4, 0.78]], [[0.4, 0.78], [0.52, 0.34]], [[-0.52, 0.34], [-0.18, 0.84]]]) tube(col, P(a[0], a[1]), P(b[0], b[1]), 0.022, 4);
  tube(B.black, P(0.4, 0.78), P(0.38, 0.98), 0.02, 4);
  const hx = [x + c * 0.38, z + s * 0.38]; tube(B.black, [hx[0] - s * 0.28, 0.98, hx[1] + c * 0.28], [hx[0] + s * 0.28, 0.98, hx[1] - c * 0.28], 0.018, 4);
}
/** row of inverted-U racks from p0 along dir (unit [dx,dz]) n racks spaced sp, bikes with probability pb */
export function bikeRow(B, R, x0, z0, dir, n, sp = 0.9, pb = 0.7, cols) {
  const nx = -dir[1], nz = dir[0];
  for (let i = 0; i < n; i++) {
    const x = x0 + dir[0] * i * sp, z = z0 + dir[1] * i * sp;
    const a = [x - nx * 0.4, z - nz * 0.4], b = [x + nx * 0.4, z + nz * 0.4];
    tube(B.steel, [a[0], 0, a[1]], [a[0], 0.8, a[1]], 0.025, 5); tube(B.steel, [b[0], 0, b[1]], [b[0], 0.8, b[1]], 0.025, 5); tube(B.steel, [a[0], 0.8, a[1]], [b[0], 0.8, b[1]], 0.025, 5);
    if (R() < pb) bike(B, x + dir[0] * 0.2, z + dir[1] * 0.2, Math.atan2(nz, nx) + (R() - 0.5) * 0.1, cols[(R() * cols.length) | 0]);
  }
}
/** park bench (slatted wood on black frame) centred x,z, along yaw (rad, direction of the seat length) */
export function bench(B, x, z, yaw, L = 1.8) {
  const c = Math.cos(yaw), s = Math.sin(yaw), nx = -s, nz = c, P = (u, v, y) => [x + c * u + nx * v, y, z + s * u + nz * v];
  for (const u of [-L / 2 + 0.15, L / 2 - 0.15]) { tube(B.black, P(u, -0.25, 0), P(u, -0.25, 0.45), 0.03, 4); tube(B.black, P(u, 0.22, 0), P(u, 0.25, 0.85), 0.03, 4); }
  for (let k = 0; k < 4; k++) { const v = -0.27 + k * 0.13; const q = [P(-L / 2, v, 0.45), P(L / 2, v, 0.45), P(L / 2, v + 0.1, 0.45), P(-L / 2, v + 0.1, 0.45)]; B.wood.q(q[0], q[3], q[2], q[1]); B.wood.q(q[0], q[1], q[2], q[3]); }
  for (let k = 0; k < 3; k++) { const y = 0.55 + k * 0.11; const q = [P(-L / 2, 0.24, y), P(L / 2, 0.24, y), P(L / 2, 0.25, y + 0.08), P(-L / 2, 0.25, y + 0.08)]; B.wood.q(q[0], q[1], q[2], q[3]); B.wood.q(q[0], q[3], q[2], q[1]); }
}
/** shrubs along a polyline bed (pts world), width w, spacing dens */
export function shrubLine(B, R, pts, w, dens, kinds) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    for (let t = 0.4; t < L - 0.2; t += dens * (0.7 + R() * 0.6)) {
      const off = (R() - 0.5) * Math.max(0, w - 0.8), x = x0 + ((x1 - x0) * t) / L + nx * off, z = z0 + ((z1 - z0) * t) / L + nz * off, r = 0.3 + R() * 0.35, k = kinds[(R() * kinds.length) | 0];
      blob(k, [x, r * 0.6, z], r, r * 0.85, r, R);
    }
  }
}
/** hip-on-flat roof over any simple polygon (local [a,b] eave ring incl. overhang): every edge slopes up at `pitch` until the
 *  roof reaches y1 (or the inset would collapse), then a flat top. Constant-offset straight skeleton: valid while every wing is
 *  wider than 2 * inset. Bt slopes (uv metres: u along the eave, v up the slope), Bf flat top, soffit optional underside. */
export function hipPoly(Bt, Bf, fr, ring, y0, y1, { pitch = 0.46, ku = 1, soffit, maxInset = 1e9 } = {}) {
  const n = ring.length; let A2 = 0;
  for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; A2 += p[0] * q[1] - q[0] * p[1]; }
  const sg = A2 > 0 ? 1 : -1, e = Math.min((y1 - y0) / Math.tan(pitch), maxInset), top = y0 + e * Math.tan(pitch);
  const nrm = (i) => { const p = ring[i], q = ring[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); return [(-dy / L) * sg, (dx / L) * sg]; }; // inward
  const ins = ring.map((p, i) => { const n1 = nrm((i + n - 1) % n), n2 = nrm(i), d = 1 + n1[0] * n2[0] + n1[1] * n2[1]; return [p[0] + (e * (n1[0] + n2[0])) / d, p[1] + (e * (n1[1] + n2[1])) / d]; });
  const W = (p, y) => { const q = fr.P(p[0], p[1]); return [q[0], y, q[1]]; }, sl = e / Math.cos(pitch);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, p = ring[i], q = ring[j], L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    const uu = (r) => ((r[0] - p[0]) * u[0] + (r[1] - p[1]) * u[1]) * ku;
    Bt.q(W(p, y0), W(q, y0), W(ins[j], top), W(ins[i], top), 1, 1, [[0, 0], [L * ku, 0], [uu(ins[j]), sl * ku], [uu(ins[i]), sl * ku]]);
  }
  if (Bf) fillPoly(Bf, ins.map((p) => fr.P(p[0], p[1])), top, 0.25);
  if (soffit) fillPoly(soffit, ring.map((p) => fr.P(p[0], p[1])), y0 - 0.01, 0.5);
  return { top, e, ins };
}
/** text quad on face f centred at sc, width w, y0..y1, offset o; uv flipped so the text reads left-to-right from outside */
export function textQuad(buf, f, sc, w, y0, y1, o = 0.02) {
  const right = f.u[0] * f.n[1] - f.u[1] * f.n[0] > 0 ? 1 : 0; // viewer's right = (n_z, -n_x)
  const s0 = sc - w / 2, s1 = sc + w / 2, ua = right ? 0 : 1, ub = 1 - ua;
  buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[ua, 0], [ub, 0], [ub, 1], [ua, 1]]);
}
/** instanced furniture from env/furniture.js PROTO entries (one InstancedMesh per material key); items {x,z,y?,yaw?,s?,color?} */
export function inst(PROTO, MATS, proto, items) {
  const out = [], Q = new Quaternion(), E = new Euler(), Mx = new Matrix4(), Pv = new Vector3(), S = new Vector3();
  if (!items.length) return out;
  for (const [key, geos] of Object.entries(proto)) {
    const geo = mergeGeometries(geos.map((g) => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(a)) c.deleteAttribute(a); if (!c.attributes.uv) c.setAttribute('uv', new Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; }));
    const m = new InstancedMesh(geo, MATS[key](), items.length); m.castShadow = m.receiveShadow = true;
    items.forEach((it, i) => { E.set(0, it.yaw || 0, 0); Q.setFromEuler(E); Mx.compose(Pv.set(it.x, it.y ?? 0, it.z), Q, S.setScalar(it.s || 1)); m.setMatrixAt(i, Mx); if (key === 'tint') m.setColorAt(i, it.color || new Color(0x884422)); });
    m.instanceMatrix.needsUpdate = true; out.push(m);
  }
  return out;
}
export const triCount = (o) => { let t = 0; o.traverse((m) => { if (!m.isMesh || !m.geometry) return; const g = m.geometry, k = g.index ? g.index.count / 3 : g.attributes.position.count / 3; t += m.isInstancedMesh ? k * m.count : k; }); return Math.round(t); };
export const drawCount = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && m.geometry?.attributes.position.count > 1 && !(m.isInstancedMesh && m.count === 0) && m.material?.colorWrite !== false) n++; }); return n; };
/** all non-empty Bufs of a dict -> meshes in group g */
export function addBufs(g, bufs, shadow = true) { for (const b of Object.values(bufs)) { if (!b.p.length) continue; const m = b.mesh(); m.castShadow = shadow; g.add(m); } return g; }
export { Group, Buf, std, rng, canvasTex, makeFace, fq, fRevS, fRevY, fBox, xBox, tube, vCyl, blob, fillPoly, ribbon };
