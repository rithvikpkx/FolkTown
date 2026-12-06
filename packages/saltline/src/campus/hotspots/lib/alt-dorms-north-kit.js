// alt/dorms-north shared kit (Owen, Tarkington, Wiley, Ford, Cary). Lives in lib/ so the hotspot glob skips it.
// Builds on the G7 extras kit (face frames, quads, boxes, tubes) and common.js (Buf, fillPoly, ribbon).
// Everything here is generated geometry merged per material; textures are canvas-drawn or the shared campus/hifi jpgs.
import { Group } from 'three';
import { Buf, fillPoly, std, tex, rng, inPoly } from './common.js';
import { canvasTex, sharedTex, makeFace, fq, fRevS, fRevY, fBox, xBox, aBox, rBox, tube, vCyl, blob, lodPump, sumTris } from './g7-extras-kit.js';
import { parallaxGlassMaterial } from './glass.js';

export { Buf, fillPoly, std, tex, rng, inPoly, canvasTex, makeFace, fq, fRevS, fRevY, fBox, xBox, aBox, rBox, tube, vCyl, blob, lodPump, sumTris, parallaxGlassMaterial };

export const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

// ---------------------------------------------------------------- terrain
// T(G): terrain sampler in world metres with polygon statistics; works without G.terrain (flat 0).
export function terrainOf(G) {
  const t = G && G.terrain && typeof G.terrain.heightAt === 'function' && !G.terrain.flat ? G.terrain : null;
  const h = (x, z) => (t ? t.heightAt(x, z) : 0);
  const samples = (poly, step = 2) => {
    const out = [];
    const [x0, z0, x1, z1] = bbox(poly);
    for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) if (inPoly(x, z, poly)) out.push(h(x, z));
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += step) out.push(h(a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L)); }
    return out.length ? out : [0];
  };
  const pct = (poly, p) => { const s = samples(poly).sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; };
  return { t, h, samples, min: (poly) => Math.min(...samples(poly)), max: (poly) => Math.max(...samples(poly)), pct };
}
export const bbox = (p) => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of p) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const centroid = (p) => { const b = bbox(p); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
export const area = (p) => Math.abs(p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;

// offset a closed ring outward by d (negative = inward), mitred
export function offsetRing(ring, d) {
  const n = ring.length, F = ring.map((a, i) => makeFace(a, ring[(i + 1) % n], ring));
  return ring.map((_, i) => {
    const f0 = F[(i - 1 + n) % n], f1 = F[i];
    const p0 = [f0.A[0] + f0.n[0] * d, f0.A[1] + f0.n[1] * d], p1 = [f1.A[0] + f1.n[0] * d, f1.A[1] + f1.n[1] * d];
    const den = f0.u[0] * f1.u[1] - f0.u[1] * f1.u[0]; if (Math.abs(den) < 1e-6) return p1;
    const t = ((p1[0] - p0[0]) * f1.u[1] - (p1[1] - p0[1]) * f1.u[0]) / den;
    return [p0[0] + f0.u[0] * t, p0[1] + f0.u[1] * t];
  });
}

// ---------------------------------------------------------------- drape (site work following the terrain)
// ribbon along pts, width w, each vertex at terrain(x,z) - lift + dy; subdivided every `seg` m
export function drapeRibbon(buf, pts, w, hAt, lift, dy = 0.04, s = 0.4, seg = 2) {
  const P = [];
  for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / seg)); for (let k = 0; k < n; k++) P.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]); }
  P.push(pts[pts.length - 1]);
  let acc = 0;
  for (let i = 0; i + 1 < P.length; i++) {
    const [x0, z0] = P[i], [x1, z1] = P[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3) continue;
    // mitre-free: per-segment normals (small overlaps at bends are hidden by polygonOffset)
    const nx = (-(z1 - z0) / L) * (w / 2), nz = ((x1 - x0) / L) * (w / 2);
    const Y = (x, z) => hAt(x, z) - lift + dy;
    const a = [x0 + nx, Y(x0 + nx, z0 + nz), z0 + nz], b = [x0 - nx, Y(x0 - nx, z0 - nz), z0 - nz], c = [x1 - nx, Y(x1 - nx, z1 - nz), z1 - nz], d = [x1 + nx, Y(x1 + nx, z1 + nz), z1 + nz];
    buf.tri(a, d, c, [acc * s, 0], [(acc + L) * s, 0], [(acc + L) * s, w * s]);
    buf.tri(a, c, b, [acc * s, 0], [(acc + L) * s, w * s], [acc * s, w * s]);
    acc += L;
  }
}
// polygon draped on the terrain: grid cells clipped crudely (cells whose centre is inside), plus the polygon's own
// triangulation used only when the terrain is flat enough (|range| < 0.05 m).
export function drapePoly(buf, ring, hAt, lift, dy = 0.03, s = 0.25, cell = 1.5) {
  const [x0, z0, x1, z1] = bbox(ring);
  let lo = Infinity, hi = -Infinity;
  for (let x = x0; x <= x1; x += 3) for (let z = z0; z <= z1; z += 3) { const y = hAt(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  if (hi - lo < 0.05) { fillPoly(buf, ring, (lo + hi) / 2 - lift + dy, s); return; }
  // fan the ring with the terrain: triangulate in plan with ShapeGeometry via fillPoly into a temp buffer, then subdivide
  const tmp = new Buf(null); fillPoly(tmp, ring, 0, s);
  const Y = (x, z) => hAt(x, z) - lift + dy;
  const sub = (a, b, c, depth) => {
    const L = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(b[0] - c[0], b[2] - c[2]), Math.hypot(c[0] - a[0], c[2] - a[2]));
    if (L <= cell * 2 || depth > 6) {
      const A = [a[0], Y(a[0], a[2]), a[2]], B = [b[0], Y(b[0], b[2]), b[2]], C = [c[0], Y(c[0], c[2]), c[2]];
      buf.tri(A, B, C, [a[0] * s, a[2] * s], [b[0] * s, b[2] * s], [c[0] * s, c[2] * s]); return;
    }
    const m = (p, q) => [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
    sub(a, ab, ca, depth + 1); sub(ab, b, bc, depth + 1); sub(ca, bc, c, depth + 1); sub(ab, bc, ca, depth + 1);
  };
  for (let i = 0; i < tmp.p.length; i += 9) sub([tmp.p[i], 0, tmp.p[i + 2]], [tmp.p[i + 3], 0, tmp.p[i + 5]], [tmp.p[i + 6], 0, tmp.p[i + 8]], 0);
}

// ---------------------------------------------------------------- walls
// wall with rectangular holes [s0,y0,s1,y1] (uv continuous; k = [ku, kv, v0])
export function holey(buf, f, s0, s1, y0, y1, holes, k = [1, 1, 0], o = 0) {
  const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
  const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
  const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) {
    // merge vertical runs of solid cells into one quad per column strip
    let j = 0;
    while (j + 1 < ys.length) {
      const cs = (xs[i] + xs[i + 1]) / 2;
      const solid = (jj) => { const cy = (ys[jj] + ys[jj + 1]) / 2; return !hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3]); };
      if (!solid(j)) { j++; continue; }
      let e = j; while (e + 2 < ys.length && solid(e + 1)) e++;
      fq(buf, f, xs[i], ys[j], xs[i + 1], ys[e + 1], o, k[0], k[1], k[2]);
      j = e + 1;
    }
  }
}
export function reveals(buf, f, s0, y0, s1, y1, dep, o = 0, k = 1) { fRevS(buf, f, s0, y0, y1, o, o - dep, k); fRevS(buf, f, s1, y0, y1, o, o - dep, k); fRevY(buf, f, s0, s1, y0, o, o - dep, k); fRevY(buf, f, s0, s1, y1, o, o - dep, k); }

// window unit set in an opening [s0..s1] x [y0..y1] of a wall at o=0
//  opts: dep (reveal depth), revMat, frame, glass (parallax buf), sill (buf) + sillOut, lintel (buf) + lintelH,
//        cols (number of lites across), rows ([fractions] of horizontal transoms), fw (frame width), louvre {buf, h}
export function windowUnit(f, s0, y0, s1, y1, o) {
  const dep = o.dep ?? 0.12, z = -dep, fw = o.fw ?? 0.05;
  if (o.revMat) reveals(o.revMat, f, s0, y0, s1, y1, dep, 0, o.revK ?? 1);
  let gy0 = y0;
  if (o.louvre) { fq(o.louvre.buf, f, s0, y0, s1, y0 + o.louvre.h, z + 0.01); gy0 = y0 + o.louvre.h; }
  if (o.panel) { fq(o.panel.buf, f, s0, y0, s1, y0 + o.panel.h, z + 0.01); gy0 = y0 + o.panel.h; }
  fq(o.glass, f, s0, gy0, s1, y1, z, 1, 1, 0);
  const F = o.frame;
  if (F) {
    const fo = z + 0.035;
    fBox(F, f, s0, s1, z, fo, y1 - fw, y1, 1); fBox(F, f, s0, s1, z, fo, gy0, gy0 + fw, 1);
    fBox(F, f, s0, s0 + fw, z, fo, gy0, y1, 1); fBox(F, f, s1 - fw, s1, z, fo, gy0, y1, 1);
    const n = o.cols ?? 1; for (let i = 1; i < n; i++) { const s = s0 + ((s1 - s0) * i) / n; fBox(F, f, s - fw * 0.6, s + fw * 0.6, z, fo, gy0, y1, 1); }
    for (const r of o.rows || []) { const y = gy0 + (y1 - gy0) * r; fBox(F, f, s0, s1, z, fo, y - fw * 0.6, y + fw * 0.6, 1); }
  }
  if (o.sill) { const so = o.sillOut ?? 0.05, sh = o.sillH ?? 0.08, se = o.sillExt ?? 0.06; fBox(o.sill, f, s0 - se, s1 + se, -dep + 0.02, so, y0 - sh, y0, 1); }
  if (o.lintel) { const lh = o.lintelH ?? 0.2, le = o.lintelExt ?? 0.1; fBox(o.lintel, f, s0 - le, s1 + le, -0.01, o.lintelOut ?? 0.02, y1, y1 + lh, 1); }
}

// door: recessed glazed door set (interior-ready: a dark vestibule box behind the glass, 2.5 m deep)
//  opts: dep, frame, glass (transparent buf), dark (vestibule buf), leaves (count), transom (y of transom bar), push (buf for bars)
export function doorSet(f, s0, s1, y1, o) {
  const dep = o.dep ?? 0.25, z = -dep, F = o.frame, n = o.leaves ?? 2, w = (s1 - s0) / n;
  if (o.revMat) reveals(o.revMat, f, s0, 0.0, s1, y1, dep, 0, o.revK ?? 1);
  fq(o.glass, f, s0, 0.02, s1, y1, z);
  if (o.dark) { // vestibule: back wall, floor, ceiling, sides
    const D = o.vest ?? 2.6;
    fq(o.dark, f, s0, 0, s1, y1, z - D);
    o.dark.q(f.P(s0, 0.01, z), f.P(s1, 0.01, z), f.P(s1, 0.01, z - D), f.P(s0, 0.01, z - D), 1, 1);
    o.dark.q(f.P(s0, y1, z - D), f.P(s1, y1, z - D), f.P(s1, y1, z), f.P(s0, y1, z), 1, 1);
    fRevS(o.dark, f, s0, 0, y1, z, z - D); fRevS(o.dark, f, s1, 0, y1, z, z - D);
  }
  if (F) {
    const fo = z + 0.05, fw = 0.07;
    fBox(F, f, s0, s1, z, fo, y1 - fw, y1, 1);
    for (let i = 0; i <= n; i++) { const s = s0 + i * w; fBox(F, f, s - fw / 2, s + fw / 2, z, fo, 0, y1, 1); }
    if (o.transom) fBox(F, f, s0, s1, z, fo, o.transom - fw / 2, o.transom + fw / 2, 1);
    fBox(F, f, s0, s1, z, fo, 0, 0.18, 1); // kick rails
    if (o.push) for (let i = 0; i < n; i++) { const c = s0 + (i + 0.5) * w; fBox(o.push, f, c - w * 0.35, c + w * 0.35, fo, fo + 0.06, 1.0, 1.05, 1); }
  }
}

// ---------------------------------------------------------------- roofs, parapets, plinths
// flat roof inside a parapet: membrane at yRoof, parapet inner face + coping cap to yCope (coping overhang co)
export function flatRoof(roofBuf, copeBuf, ring, yRoof, yCope, { inset = 0.3, co = 0.04, innerBuf = null, s = 0.25 } = {}) {
  const inner = offsetRing(ring, -inset), n = ring.length;
  fillPoly(roofBuf, inner, yRoof, s);
  const ib = innerBuf || copeBuf;
  for (let i = 0; i < n; i++) {
    const p = inner[i], q = inner[(i + 1) % n], a = ring[i], b = ring[(i + 1) % n];
    ib.q([p[0], yRoof, p[1]], [q[0], yRoof, q[1]], [q[0], yCope - 0.12, q[1]], [p[0], yCope - 0.12, p[1]], 1, 1);
  }
  if (copeBuf) {
    const out = offsetRing(ring, co), cin = offsetRing(ring, -inset - co);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      copeBuf.q([out[i][0], yCope, out[i][1]], [out[j][0], yCope, out[j][1]], [cin[j][0], yCope, cin[j][1]], [cin[i][0], yCope, cin[i][1]], 1, 1);
      copeBuf.q([out[i][0], yCope - 0.12, out[i][1]], [out[j][0], yCope - 0.12, out[j][1]], [out[j][0], yCope, out[j][1]], [out[i][0], yCope, out[i][1]], 1, 1);
      copeBuf.q([cin[j][0], yCope - 0.12, cin[j][1]], [cin[i][0], yCope - 0.12, cin[i][1]], [cin[i][0], yCope, cin[i][1]], [cin[j][0], yCope, cin[j][1]], 1, 1);
    }
  }
  return inner;
}
// outward vertical skirt round a ring from y0 up to y1 (exposed foundations / plinth), uv in metres * k
export function skirt(buf, ring, y0, y1, k = 1, o = 0) {
  const r = o ? offsetRing(ring, o) : ring, n = r.length;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    buf.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[acc * k, y0 * k], [(acc + L) * k, y0 * k], [(acc + L) * k, y1 * k], [acc * k, y1 * k]]);
    acc += L;
  }
}
// gable / hip roof helpers: hipped roof over a rectangle [cx,cz] half sizes hx (along yaw) hz, eave y0, ridge y1, hip inset
export function hipRoof(buf, cx, cz, hx, hz, yaw, y0, y1, k = 0.5, hip = null) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [cx + x * c - z * s, y, cz + x * s + z * c];
  const hp = hip ?? Math.min(hz, hx); // hip run on the short ends; ridge half-length = hx - hp
  const r = Math.max(0, hx - hp);
  const A = P(-hx, y0, -hz), B = P(hx, y0, -hz), C = P(hx, y0, hz), D = P(-hx, y0, hz), R0 = P(-r, y1, 0), R1 = P(r, y1, 0);
  const sl = Math.hypot(hz, y1 - y0);
  buf.q(A, R0, R1, B, 1, 1, [[0, 0], [hp * k, sl * k], [(hp + 2 * r) * k, sl * k], [2 * hx * k, 0]].map((q) => q)); // N slope (wound below)
  buf.q(C, R1, R0, D, 1, 1, [[0, 0], [hp * k, sl * k], [(hp + 2 * r) * k, sl * k], [2 * hx * k, 0]]);
  buf.tri(B, R1, C, [0, 0], [hz * k, sl * k], [2 * hz * k, 0]); buf.tri(D, R0, A, [0, 0], [hz * k, sl * k], [2 * hz * k, 0]);
}

// ---------------------------------------------------------------- textures (canvas)
// brick: course height ch (m), brick length bl (m), tile tw x th metres, colours [r,g,b] base + jitter, mortar colour
export function brickTex({ seed = 1, base = [150, 70, 50], jit = 30, dark = 0.18, light = 0.08, mortar = '#b5aa9a', bl = 0.2, ch = 0.0675, tw = 2.4, th = 1.62, px = 1024, bond = 'running', headerEvery = 0 } = {}) {
  const W = px, H = Math.round((px * th) / tw);
  return canvasTex(W, H, (g) => {
    const R = rng(seed); g.fillStyle = mortar; g.fillRect(0, 0, W, H);
    const rows = Math.round(th / ch), cols = Math.round(tw / bl), bw = W / cols, bh = H / rows, mj = Math.max(1.5, bh * 0.16);
    for (let r = 0; r < rows; r++) {
      const header = headerEvery && r % headerEvery === 0, n = header ? cols * 2 : cols, w = header ? bw / 2 : bw;
      const off = bond === 'stack' ? 0 : header ? w / 2 : r % 2 ? bw / 2 : 0;
      for (let k = -1; k <= n; k++) {
        const x = k * w + off, q = R(), fl = R(), dk = fl < dark ? 0.72 + R() * 0.12 : fl > 1 - light ? 1.12 + R() * 0.1 : 1;
        const cr = Math.min(255, (base[0] + (q - 0.5) * jit) * dk), cg = Math.min(255, (base[1] + (q - 0.5) * jit * 0.7) * dk), cb = Math.min(255, (base[2] + (q - 0.5) * jit * 0.5) * dk);
        g.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`; g.fillRect(x + mj / 2, r * bh + mj / 2, w - mj, bh - mj);
        g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x + mj / 2, r * bh + bh - mj * 1.2, w - mj, mj * 0.7);
        g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + mj / 2, r * bh + mj / 2, w - mj, mj * 0.5);
        for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(x + R() * w, r * bh + R() * bh, 2 + R() * 4, 1 + R() * 2); }
      }
    }
  });
}
// smooth stone / precast with faint joints every jw x jh metres (tile tw x th)
export function stoneTex({ seed = 2, base = [214, 206, 188], jit = 10, joint = 'rgba(90,80,65,.35)', tw = 2.4, th = 1.2, jw = 1.2, jh = 0.6, px = 512, speck = 1400 } = {}) {
  const W = px, H = Math.round((px * th) / tw);
  return canvasTex(W, H, (g) => {
    const R = rng(seed); g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; g.fillRect(0, 0, W, H);
    for (let i = 0; i < speck; i++) { const v = (R() - 0.5) * jit * 2; g.fillStyle = `rgba(${base[0] + v | 0},${base[1] + v | 0},${base[2] + v | 0},.5)`; g.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 3); }
    const sx = W / tw, sy = H / th; g.fillStyle = joint;
    for (let y = 0; y < th - 1e-6; y += jh) { g.fillRect(0, y * sy, W, 2); const row = Math.round(y / jh); for (let x = row % 2 ? jw / 2 : 0; x < tw - 1e-6; x += jw) g.fillRect(x * sx, y * sy, 2, jh * sy); }
  });
}
// text sign (clamped): lines [{t, size, color, font, y}], background colour or null
export function textTex(w, h, lines, bg = null, { pad = 0 } = {}) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const L of lines) { g.fillStyle = L.color || '#fff'; g.font = `${L.weight || 'bold'} ${L.size}px ${L.font || 'Helvetica, Arial, sans-serif'}`; g.fillText(L.t, L.x ?? w / 2, L.y, w - pad * 2); }
  }, { repeat: false });
}
// far facade tile: one bay (bw m) x height hh (m); draw(g, W, H, y(m)) paints details
export function farTileTex(bw, hh, wall, draw, px = 128) {
  const W = px, H = Math.round((px * hh) / bw);
  return canvasTex(W, Math.min(1024, H), (g, w, h) => { g.fillStyle = wall; g.fillRect(0, 0, w, h); draw(g, w, h, (m) => h - (m / hh) * h, (m) => (m / bw) * w); });
}
export const UV01 = [[0, 0], [1, 0], [1, 1], [0, 1]];
export function signQuad(buf, f, s0, y0, s1, y1, o) { buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, UV01); }

// ---------------------------------------------------------------- site props (positions in group-local x,z; y = ground)
// Purdue campus lamp: black fluted pole with an acorn/lantern head (the "Purdue standard"), h = 4.2 m
export function campusLamp(B, x, y, z, h = 4.2) {
  vCyl(B.black, x, z, 0.16, y, y + 0.5, 10, undefined, 0.11); vCyl(B.black, x, z, 0.065, y + 0.5, y + h - 0.45, 8);
  vCyl(B.black, x, z, 0.14, y + h - 0.45, y + h - 0.32, 10);
  vCyl(B.lamp, x, z, 0.17, y + h - 0.32, y + h + 0.12, 10, undefined, 0.2);
  vCyl(B.black, x, z, 0.22, y + h + 0.12, y + h + 0.2, 10, undefined, 0.08); vCyl(B.black, x, z, 0.03, y + h + 0.2, y + h + 0.38, 4);
}
// bollard light
export function bollard(B, x, y, z) { vCyl(B.black, x, z, 0.1, y, y + 0.85, 8); vCyl(B.lamp, x, z, 0.085, y + 0.62, y + 0.8, 8); }
// bench: slatted wood seat on black frames, yaw = facing direction
export function bench(B, x, y, z, yaw, L = 1.8) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = 0; i < 4; i++) rBox(B.wood, x - s * (0.05 + i * 0.11) * 0, z, L / 2, 0.045, -yaw, y + 0.44, y + 0.47, 1); // seat slab
  rBox(B.wood, x - s * 0.0 + c * 0, z, L / 2, 0.2, -yaw, y + 0.42, y + 0.46, 1);
  const bx = x - s * 0.22, bz = z + c * 0.22; rBox(B.wood, bx, bz, L / 2, 0.025, -yaw, y + 0.55, y + 0.85, 1);
  for (const u of [-L / 2 + 0.15, L / 2 - 0.15]) { const px = x + c * u, pz = z + s * u; rBox(B.black, px, pz, 0.03, 0.24, -yaw, y, y + 0.44, 1); rBox(B.black, px - s * 0.22, pz + c * 0.22, 0.03, 0.03, -yaw, y + 0.44, y + 0.86, 1); }
}
export function trashCan(B, x, y, z) { vCyl(B.black, x, z, 0.3, y, y + 0.95, 10); vCyl(B.black, x, z, 0.33, y + 0.95, y + 1.02, 10); }
// bicycle (x,z = middle, yaw = direction of travel)
export function bike(B, x, y, z, yaw, col) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, h) => [x + c * u, y + h, z + s * u];
  for (const u of [-0.52, 0.52]) for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2, r = 0.34; tube(B.black, P(u + Math.cos(a0) * r, 0.34 + Math.sin(a0) * r), P(u + Math.cos(a1) * r, 0.34 + Math.sin(a1) * r), 0.022, 3); }
  for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [0.4, 0.78]], [[-0.05, 0.36], [-0.18, 0.84]], [[-0.18, 0.84], [0.4, 0.78]], [[0.4, 0.78], [0.52, 0.34]], [[-0.52, 0.34], [-0.18, 0.84]]]) tube(col, P(a[0], a[1]), P(b[0], b[1]), 0.022, 3);
  tube(B.black, P(0.4, 0.78), P(0.38, 0.98), 0.02, 3); const hx = [x + c * 0.38, z + s * 0.38]; tube(B.black, [hx[0] - s * 0.28, y + 0.98, hx[1] + c * 0.28], [hx[0] + s * 0.28, y + 0.98, hx[1] - c * 0.28], 0.018, 3);
  rBox(B.black, x + c * -0.2, z + s * -0.2, 0.13, 0.05, -yaw, y + 0.86, y + 0.92, 1);
}
// row of inverted-U racks along a line from (x0,z0) to (x1,z1); bikes perpendicular, fill = probability
export function bikeRow(B, x0, z0, x1, z1, yAt, R, fill = 0.7, cols = null) {
  const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, n = Math.max(1, Math.floor(L / 0.95));
  const yaw = Math.atan2(ux, -uz) /* perpendicular */;
  const pal = cols || [B.black, B.bikeR, B.bikeB, B.metal, B.bikeG];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ux * i * (L / n), z = z0 + uz * i * (L / n), y = yAt(x, z);
    const nx = -uz * 0.4, nz = ux * 0.4;
    tube(B.metal, [x - nx, y, z - nz], [x - nx, y + 0.8, z - nz], 0.025, 5); tube(B.metal, [x + nx, y, z + nz], [x + nx, y + 0.8, z + nz], 0.025, 5); tube(B.metal, [x - nx, y + 0.8, z - nz], [x + nx, y + 0.8, z + nz], 0.025, 5);
    if (R() < fill) bike(B, x + ux * 0.3, y, z + uz * 0.3, Math.atan2(nz, nx) + (R() < 0.5 ? Math.PI : 0), pal[(R() * pal.length) | 0]);
  }
}
// pad-mounted AC / condenser unit
export function condenser(B, x, y, z, w = 1.1, d = 1.1, h = 1.0) { aBox(B.metal, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, 1); vCyl(B.black, x, z, Math.min(w, d) * 0.38, y + h, y + h + 0.02, 10); }
// dumpster with lid
// parked car stand-in: body, glazed cabin, roof, wheels, lights. yaw = heading of the car's length (x + cos, z + sin)
// pick a paint buffer for car(): silver, white, grey and black dominate, as in a real lot
export const carPaint = (B, R) => { const ks = ['carSilver', 'carWhite', 'carGrey', 'carBlack', 'carSilver', 'carWhite', 'carBlue', 'carRed', 'carGrey', 'carNavy', 'carMaroon', 'carBlack']; /* no olive / khaki (coordinator) */ return B[ks[(R() * ks.length) | 0]] ?? B.metal; };
export function car(B, x, y, z, yaw, col, glass = B.carGlass ?? B.black) { // round 3 (Hilltop review): a lofted sedan instead of stacked boxes; round 4: shoulder crease, wheel arches, mirrors, hubs, tail lamps, glossy paint
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, h, w) => [x + c * u - s * w, y + h, z + s * u + c * w];
  const prism = (buf, poly, w0, w1) => { // poly: (u, h) counter-clockwise seen from +w (convex), extruded from w0 to w1
    const n = poly.length;
    for (let i = 1; i + 1 < n; i++) { buf.tri(P(...poly[0], w1), P(...poly[i], w1), P(...poly[i + 1], w1), [0, 0], [0, 0], [0, 0]); buf.tri(P(...poly[0], w0), P(...poly[i + 1], w0), P(...poly[i], w0), [0, 0], [0, 0], [0, 0]); }
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; buf.q(P(...a, w0), P(...b, w0), P(...b, w1), P(...a, w1), 1, 1); }
  };
  // loft: like prism, but each side face sits at w = wA(h) / wB(h), so the section narrows with height (chamfered shoulders, tumblehome)
  const loft = (buf, poly, wA, wB) => {
    const n = poly.length, A = (p) => P(p[0], p[1], wA(p[1])), Bv = (p) => P(p[0], p[1], wB(p[1]));
    for (let i = 1; i + 1 < n; i++) { buf.tri(Bv(poly[0]), Bv(poly[i]), Bv(poly[i + 1]), [0, 0], [0, 0], [0, 0]); buf.tri(A(poly[0]), A(poly[i + 1]), A(poly[i]), [0, 0], [0, 0], [0, 0]); }
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; buf.q(A(a), A(b), Bv(b), Bv(a), 1, 1); }
  };
  const trim = B.carTrim ?? B.black;
  // round 6 (coordinator: the body read as a hard box): plan taper rounds the four corners past |u| 1.85; w(u, h) solids with centroid-fanned sides
  const taper = (u) => { const e = Math.max(0, Math.abs(u) - 1.85); return 1 - e * e * 0.6; };
  const solid = (buf, poly, wf) => { // poly (u, h) counter-clockwise seen from +w; side faces at -/+ wf(u, h)
    const n = poly.length, cu = poly.reduce((a, p) => a + p[0], 0) / n, ch = poly.reduce((a, p) => a + p[1], 0) / n, cw = wf(cu, ch);
    const A = (p) => P(p[0], p[1], -wf(p[0], p[1])), Bv = (p) => P(p[0], p[1], wf(p[0], p[1]));
    for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; buf.tri(P(cu, ch, cw), Bv(a), Bv(b), [0, 0], [0, 0], [0, 0]); buf.tri(P(cu, ch, -cw), A(b), A(a), [0, 0], [0, 0], [0, 0]); buf.q(A(a), A(b), Bv(b), Bv(a), 1, 1); }
  };
  // round 5 (coordinator: hood and roof read as one olive slab, no cabin): chamfered body, a clearly separate greenhouse with tumblehome, raked glass, painted A/B/C pillars
  solid(col, [[-2.25, 0.3], [-2.1, 0.3], [-1.85, 0.3], [1.85, 0.3], [2.05, 0.3], [2.2, 0.3], [2.27, 0.44], [2.3, 0.58], [2.281, 0.62], [2.1, 0.62], [1.85, 0.62], [-1.85, 0.62], [-2.1, 0.62], [-2.286, 0.62], [-2.3, 0.57], [-2.29, 0.42]],
    (u, h) => (0.84 + 0.04 * Math.min(1, (h - 0.3) / 0.14)) * taper(u)); // lower body: tucked under, corners rounded in plan
  const wb = (h) => 0.84 - Math.max(0, h - 0.66) * 0.4; // shoulder chamfer above the crease
  solid(col, [[-2.286, 0.62], [-2.1, 0.62], [-1.85, 0.62], [1.85, 0.62], [2.1, 0.62], [2.281, 0.62], [2.24, 0.74], [2.12, 0.8], [1.85, 0.82], [1.12, 0.875], [-1.72, 0.9], [-1.85, 0.885], [-2.1, 0.853], [-2.2, 0.84]],
    (u, h) => wb(h) * taper(u)); // upper body, stepped in: the shoulder crease
  const wg = (h) => 0.74 - (h - 0.88) * 0.34, gp = [[1.12, 0.875], [0.12, 1.31], [-0.98, 1.33], [-1.74, 0.9]]; // greenhouse: 0.74 at the belt, 0.59 at the roof
  loft(glass, gp, (h) => -wg(h), wg);
  loft(col, [[-1.0, 1.32], [0.16, 1.3], [0.1, 1.37], [-1.0, 1.385]], (h) => -wg(h) - 0.01, (h) => wg(h) + 0.01); // roof panel
  for (const sd of [-1, 1]) { // pillars, proud of the side glass only
    const i0 = (h) => sd * (wg(h) - 0.02), o0 = (h) => sd * (wg(h) + 0.015), lo = sd > 0 ? i0 : o0, hi = sd > 0 ? o0 : i0;
    loft(col, [[1.12, 0.875], [1.0, 0.875], [0.02, 1.31], [0.12, 1.31]].reverse(), lo, hi); // A pillar along the windscreen
    loft(col, [[-0.46, 0.88], [-0.3, 0.88], [-0.3, 1.32], [-0.46, 1.32]], lo, hi); // B pillar
    loft(col, [[-1.74, 0.9], [-1.5, 0.9], [-0.84, 1.33], [-0.98, 1.33]], lo, hi); // C pillar
    loft(trim, [[-1.6, 0.875], [0.98, 0.875], [0.98, 0.9], [-1.6, 0.9]], lo, hi); // black belt moulding under the side glass
  }
  for (const u of [2.18, -2.3]) solid(trim, [[u, 0.3], [u + 0.14, 0.3], [u + 0.15, 0.5], [u + 0.01, 0.5]], (uu) => 0.87 * taper(uu)); // bumpers, following the rounded corners
  prism(trim, [[-2.2, 0.26], [2.15, 0.26], [2.15, 0.33], [-2.2, 0.33]], -0.7, 0.7); // sill / underbody shadow line
  const arc = (u) => Array.from({ length: 9 }, (_, i) => { const t = Math.PI - (i * Math.PI) / 8; return [u + 0.46 * Math.cos(t), 0.3 + 0.32 * Math.sin(t)]; });
  for (const u of [-1.42, 1.38]) for (const sd of [-1, 1]) { // wheel arch: a dark half-disc just proud of the side, then the tyre and a bright hub
    const ws = sd * 0.884, A = arc(u);
    for (let i = 0; i + 1 < A.length; i++) { const a = P(u, 0.3, ws), b = P(...A[i], ws), d = P(...A[i + 1], ws); if (sd > 0) trim.tri(a, d, b, [0, 0], [0, 0], [0, 0]); else trim.tri(a, b, d, [0, 0], [0, 0], [0, 0]); }
    // round 6: 16-sided matte tyre (10 read polygonal), open inboard; outer faces are single discs to keep the lot's tris down
    const disc = (buf, w, r, n) => { for (let i = 0; i < n; i++) { const t0 = (i * 2 * Math.PI) / n, t1 = ((i + 1) * 2 * Math.PI) / n, c0 = P(u, 0.33, w), a = P(u + r * Math.cos(t0), 0.33 + r * Math.sin(t0), w), b = P(u + r * Math.cos(t1), 0.33 + r * Math.sin(t1), w); if (sd > 0) buf.tri(c0, a, b, [0, 0], [0, 0], [0, 0]); else buf.tri(c0, b, a, [0, 0], [0, 0], [0, 0]); } };
    tube(B.carTyre ?? B.black, P(u, 0.33, sd * 0.89), P(u, 0.33, sd * 0.66), 0.33, 16, false);
    disc(B.carTyre ?? B.black, sd * 0.89, 0.33, 16);
    disc(B.carHub ?? B.metal, sd * 0.896, 0.2, 12); // lighter hub
    disc(B.carTyre ?? B.black, sd * 0.9, 0.06, 6); // dark hub centre
  }
  for (const sd of [-1, 1]) prism(col, [[0.92, 0.92], [1.08, 0.92], [1.05, 1.04], [0.92, 1.04]], sd > 0 ? 0.74 : -0.97, sd > 0 ? 0.97 : -0.74); // mirrors
  if (B.lamp) for (const sd of [-0.56, 0.56]) { const p = P(2.27, 0, sd); rBox(B.lamp, p[0], p[2], 0.02, 0.17, -yaw, y + 0.6, y + 0.72, 1); }
  if (B.carTail) for (const sd of [-0.58, 0.58]) { const p = P(-2.3, 0, sd); rBox(B.carTail, p[0], p[2], 0.02, 0.15, -yaw, y + 0.66, y + 0.8, 1); }
}
export function dumpster(B, x, y, z, yaw, col) { rBox(col, x, z, 0.95, 0.75, -yaw, y + 0.15, y + 1.3, 1); rBox(B.black, x, z, 0.98, 0.78, -yaw, y + 1.3, y + 1.38, 1); }
// shrubs along a polyline (foundation planting), offset by `off` metres
export function shrubLine(B, pts, yAt, R, { gap = 1.1, r = 0.45, mats = null, off = 0 } = {}) {
  const ms = mats || [B.shrub, B.shrub2];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    for (let t = gap / 2; t < L; t += gap * (0.8 + R() * 0.4)) { const x = x0 + ((x1 - x0) * t) / L + nx * off, z = z0 + ((z1 - z0) * t) / L + nz * off, rr = r * (0.75 + R() * 0.5); blob(ms[(R() * ms.length) | 0], [x, yAt(x, z) + rr * 0.6, z], rr, rr * 0.85, rr, R); }
  }
}

// ---------------------------------------------------------------- materials common to the team
export function siteMats() {
  return {
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd09a86, roughness: 0.9, ...POFF }),
    asph: std({ map: tex('walk/asphalt-albedo.jpg'), roughness: 0.95, ...POFF }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xc8d8a8, roughness: 1, ...POFF }),
    // world: siteMats() runs once per building; the mulch canvas is identical each time, so it is shared (sharedTex)
    mulch: std({ map: sharedTex('dorms-north-kit:mulch', () => canvasTex(256, 256, (g) => { const R = rng(5); g.fillStyle = '#4a3326'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { const v = R(); g.fillStyle = `rgb(${60 + v * 50 | 0},${40 + v * 30 | 0},${28 + v * 20 | 0})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 6, 1 + R() * 2); } })), roughness: 1, ...POFF }),
    shrub: std({ color: 0x4d6b2e, roughness: 0.9 }),
    shrub2: std({ color: 0x5f7a35, roughness: 0.9 }),
    yew: std({ color: 0x31492a, roughness: 0.9 }),
    black: std({ color: 0x1d1e20, roughness: 0.5, metalness: 0.5 }),
    metal: std({ color: 0x8a8d90, roughness: 0.45, metalness: 0.6 }),
    wood: std({ color: 0x8a6a48, roughness: 0.8 }),
    lamp: std({ color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 0.6, roughness: 0.3 }),
    bikeR: std({ color: 0x8e2b25, roughness: 0.5, metalness: 0.3 }),
    bikeB: std({ color: 0x2d4e7e, roughness: 0.5, metalness: 0.3 }),
    bikeG: std({ color: 0x4d5a3a, roughness: 0.5, metalness: 0.3 }),
    paint: std({ color: 0xe9e6dc, roughness: 0.8, ...POFF }),
    gold: std({ color: 0xc28e0e, roughness: 0.45, metalness: 0.5 }),
    // car paints (round 4, coordinator: the sedans read as untextured white boxes): glossy, slightly metallic, a realistic parking-lot mix
    carWhite: std({ color: 0xe4e4e0, roughness: 0.3, metalness: 0.25 }),
    carSilver: std({ color: 0xa9adb1, roughness: 0.28, metalness: 0.7 }),
    carGrey: std({ color: 0x55595e, roughness: 0.3, metalness: 0.6 }),
    carBlack: std({ color: 0x18191b, roughness: 0.25, metalness: 0.5 }),
    carBlue: std({ color: 0x1f3a66, roughness: 0.3, metalness: 0.55 }),
    carRed: std({ color: 0x7e1a1a, roughness: 0.3, metalness: 0.5 }),
    carNavy: std({ color: 0x1a2440, roughness: 0.28, metalness: 0.55 }),
    carMaroon: std({ color: 0x4a1620, roughness: 0.3, metalness: 0.5 }),
    carGlass: std({ color: 0x3b4a58, roughness: 0.1, metalness: 0.2 }), // lighter blue-grey tint so the cabin reads apart from the paint
    carTrim: std({ color: 0x232426, roughness: 0.7, metalness: 0.1 }),
    carTail: std({ color: 0x8a1410, emissive: 0x3a0604, roughness: 0.3 }),
    carTyre: std({ color: 0x1a1a1b, roughness: 0.95, metalness: 0 }),
    carHub: std({ color: 0xc4c6c8, roughness: 0.45, metalness: 0.35 }), // round 5: less mirror-like (at 0.8 the hubs picked up the lawn and read green)
    membrane: membraneMat(),
  };
}
// weathered single-ply roof membrane: light grey (not white: white glares from the air), darker lap seams every sheet,
// ponding stains and foot-traffic streaks. Used with fillPoly uv scale 0.5 (1 uv = 2 m): one 256 px tile = 2 x 2 m, seam per tile
let _membrane = null;
export function membraneMat() {
  _membrane ??= canvasTex(256, 256, (g, w, h) => {
    const R = rng(31);
    g.fillStyle = '#a2a3a0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = R(); g.fillStyle = `rgba(${v < 0.5 ? '70,70,68' : '200,200,196'},${0.04 + R() * 0.06})`; g.fillRect(R() * w, R() * h, 3 + R() * 18, 2 + R() * 10); }
    for (let i = 0; i < 6; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(80,78,72,.16)'); gr.addColorStop(1, 'rgba(80,78,72,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.fillStyle = 'rgba(60,60,58,.55)'; g.fillRect(0, 0, w, 3); // lap seam
    g.fillStyle = 'rgba(60,60,58,.25)'; g.fillRect(0, 3, w, 3);
    g.fillStyle = 'rgba(60,60,58,.18)'; g.fillRect(w / 2 - 1, 0, 2, h); // end lap (faint)
  });
  return std({ map: _membrane, roughness: 0.92 });
}
// multicolour blend roof tile (Ford, Cary: red, green, brown and purple-grey slate-shaped tiles laid at random, offset courses).
// 512 px = 2 m square: 12 courses (16.7 cm exposure) x 8 tiles (25 cm). Canvas top = up-slope (three.js flipY: uv v grows toward the ridge), so each course
// is shadowed just below the butt of the course above. Returns a material with a matching canvas normal map. Use uv 0.5 (1 uv = 2 m).
const _mixTile = {};
// palettes ([[r,g,b], weight]): ford = weathered red-brown / purple-brown / warm grey blend; cary = darker slate (grey-green,
// dull red, purple, charcoal) as on the Cary photos
export const MIX_PALETTES = {
  ford: [[[116, 74, 62], 0.3], [[98, 72, 68], 0.2], [[86, 82, 79], 0.18], [[90, 87, 76], 0.1], [[74, 64, 66], 0.14], [[106, 86, 72], 0.08]],
  cary: [[[80, 84, 76], 0.24], [[66, 74, 64], 0.14], [[98, 64, 56], 0.2], [[80, 68, 76], 0.2], [[60, 60, 62], 0.22]],
};
export function mixTileMat({ color = 0xffffff, roughness = 0.8, ns = 0.9, pal = 'ford', seed = 77 } = {}) {
  const key = pal + seed;
  if (!_mixTile[key]) {
    const N = 512, C = 12, T = 8, ch = N / C, tw = N / T, R = rng(seed), P = MIX_PALETTES[pal] || MIX_PALETTES.ford;
    // colours cluster in short runs and patches like a hand-laid blend instead of per-tile noise
    const pick = () => { let r = R(); for (const [c, w] of P) { if ((r -= w) < 0) return c; } return P[0][0]; };
    const base = Array.from({ length: C }, () => new Array(T).fill(null));
    for (let r = 0; r < C; r++) for (let c = 0; c < T; c++) { const q = R(); base[r][c] = q < 0.3 && c ? base[r][c - 1] : q < 0.55 && r ? base[r - 1][c] : pick(); }
    const tiles = base.map((row) => [...row, row[0]].map((c) => { const j = 0.93 + R() * 0.12; return [c[0] * j, c[1] * j, c[2] * j, R() * 0.08 - 0.04]; }));
    const H = new Float32Array(N * N), col = new Uint8ClampedArray(N * N * 4), RN = rng(seed + 1);
    for (let y = 0; y < N; y++) {
      const r = (y / ch) | 0, v = (y - r * ch) / ch, off = r % 2 ? tw / 2 : 0;
      for (let x = 0; x < N; x++) {
        const xx = (x + off) % N, c = (xx / tw) | 0, u = (xx - c * tw) / tw, t = tiles[r][c % T];
        const joint = u < 0.03 || u > 0.97, tip = v > 0.93; // vertical gaps; rounded butt corners
        let h = 0.25 + v * 0.75 + t[3]; if (joint) h = 0.05; if (tip && (u < 0.08 || u > 0.92)) h *= 0.6;
        H[y * N + x] = h;
        const n = 0.97 + RN() * 0.05, sh = v < 0.12 ? 0.55 + (v / 0.12) * 0.45 : 1, k = (joint ? 0.45 : 1) * sh * n * (0.92 + v * 0.12), i = (y * N + x) * 4;
        col[i] = t[0] * k; col[i + 1] = t[1] * k; col[i + 2] = t[2] * k; col[i + 3] = 255;
      }
    }
    const map = canvasTex(N, N, (g) => g.putImageData(new ImageData(col, N, N), 0, 0));
    const normalMap = canvasTex(N, N, (g) => {
      const d = new Uint8ClampedArray(N * N * 4), at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * 2.5, dy = (at(x, y + 1) - at(x, y - 1)) * 2.5, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
        d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
      g.putImageData(new ImageData(d, N, N), 0, 0);
    }, { srgb: false });
    _mixTile[key] = { map, normalMap };
  }
  const m = std({ map: _mixTile[key].map, normalMap: _mixTile[key].normalMap, color, roughness });
  m.normalScale.set(ns, ns);
  return m;
}
// far-LOD flat colour of the blend tile (average of the palette)
export const MIX_TILE_FAR = 0x5f514c, MIX_TILE_FAR_CARY = 0x4c4a48;
export const bufsOf = (M) => Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
export function assemble(ID, B, F, C, FAR, extras = []) {
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  for (const b of Object.values(F)) if (b.p.length) { const m = b.mesh(); m.castShadow = false; far.add(m); }
  near.name = ID + '_near'; far.name = ID + '_far'; far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera, isFar) => { for (const e of extras) e.update?.(camera); });
  group.add(near, far, pump, ...extras);
  return { group, near, far, tris: sumTris(B), trisFar: sumTris(F), draws: near.children.length, drawsFar: far.children.length };
}
