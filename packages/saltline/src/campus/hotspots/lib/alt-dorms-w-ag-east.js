// Shared helpers for the east end of the Agricultural Mall (agad.js, pfendler.js, whistler.js), team dorms-w. Lives in lib/ so the hotspot
// glob skips it. Built on the g5 kit (K = kit(id, mats)): a rotated local plan frame, standing-seam metal and two-line carved lettering
// textures, segmental / round arched windows cut into kit walls, recessed panels, modillion rows, gable-less roof slopes (for a bar whose
// ends run into hipped cross wings), simple hip / gable prisms and the shallow lit lobby seen through clear entrance glass.
import { std } from './common.js';
import { canvasTex, tube } from './g7-extras-kit.js';
import { upN } from './g5-farwest-kit.js';

// local plan frame: origin O [x,z], u axis rotated th radians from +x (east) towards +z (south); L(u, v) -> world [x, z]
export function frame(O, th) {
  const c = Math.cos(th), s = Math.sin(th);
  const L = (u, v) => [O[0] + u * c - v * s, O[1] + u * s + v * c];
  L.n = (nu, nv) => [nu * c - nv * s, nu * s + nv * c]; // local direction -> world
  L.ring = (r) => r.map(([u, v]) => L(u, v));
  return L;
}

// standing-seam metal roofing: n seams per texture tile (tile = 1/su m across the slope), seams run down the slope (texture v)
export function seamTex({ base = [192, 128, 104], n = 11, seed = 3 } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    let z = seed; const R = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; g.fillRect(0, 0, w, h);
    const pw = w / n;
    for (let i = 0; i < n; i++) { const k = (R() - 0.5) * 14; g.fillStyle = k > 0 ? `rgba(255,235,220,${k / 120})` : `rgba(40,20,10,${-k / 120})`; g.fillRect(i * pw, 0, pw, h); } // pan-to-pan tone
    for (let i = 0; i < 1400; i++) { g.fillStyle = R() < 0.5 ? 'rgba(60,30,20,.05)' : 'rgba(255,240,230,.05)'; g.fillRect(R() * w, R() * h, 2 + R() * 6, 1); } // weathering
    for (let i = 0; i < n; i++) { const x = i * pw; g.fillStyle = 'rgba(255,236,222,.55)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(50,25,15,.35)'; g.fillRect(x + 2, 0, 3, h); }
  });
}
export const seamMat = (o = {}) => std({ map: seamTex(o), roughness: o.rough ?? 0.5, metalness: o.metal ?? 0.3 });

// carved limestone lettering on one or more lines (ERECTED / A.D. 1908)
export function carvedLines(lines, { w = 512, h = 256, bg = '#d6cfbd', fg = '#5e5547', px = 78, sp = 10 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.07)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${px}px Georgia, "Times New Roman", serif`; if ('letterSpacing' in g) g.letterSpacing = sp + 'px';
    lines.forEach((t, i) => { const y = h * (i + 0.5) / lines.length; g.fillStyle = 'rgba(255,255,250,.55)'; g.fillText(t, w / 2 + 2, y + 3); g.fillStyle = fg; g.fillText(t, w / 2, y); });
  }, { repeat: false });
}

// segmental (or semicircular when rise = hw) arc in a face's (s, y) plane from c - hw (springing ys) over the crown yc to c + hw
export function arcPts(c, hw, ys, yc, n = 10, grow = 0) {
  const h = Math.max(0.01, yc - ys), R = (hw * hw + h * h) / (2 * h), cy = yc - R, t0 = Math.asin(Math.min(1, hw / R)), pts = [];
  for (let i = 0; i <= n; i++) { const t = -t0 + (2 * t0 * i) / n; pts.push([c + (R + grow) * Math.sin(t), cy + (R + grow) * Math.cos(t), t]); }
  return pts;
}

export function arcY(c, hw, ys, yc, s) { const h = Math.max(0.01, yc - ys), R = (hw * hw + h * h) / (2 * h); return yc - R + Math.sqrt(Math.max(0, R * R - (s - c) * (s - c))); }

// sloped slab along a face from (sa, ya) to (sb, yb), th thick (downwards), between o0 and o1 (raking cornices, copings)
export function slab(f, buf, sa, ya, sb, yb, th, o0, o1) {
  const P = f.P;
  buf.q(P(sa, ya - th, o1), P(sb, yb - th, o1), P(sb, yb, o1), P(sa, ya, o1), 1, 1); // front
  buf.q(P(sa, ya, o1), P(sb, yb, o1), P(sb, yb, o0), P(sa, ya, o0), 1, 1); // top
  buf.q(P(sa, ya - th, o0), P(sb, yb - th, o0), P(sb, yb - th, o1), P(sa, ya - th, o1), 1, 1); // underside
  buf.q(P(sa, ya - th, o0), P(sa, ya - th, o1), P(sa, ya, o1), P(sa, ya, o0), 1, 1); buf.q(P(sb, yb - th, o1), P(sb, yb - th, o0), P(sb, yb, o0), P(sb, yb, o1), 1, 1);
}

// arched window in a kit wall: the wall must have the hole [s0, y0, s1, yc]. Fills the spandrels above the arc with the wall material,
// draws reveals (jambs, sill, arched soffit), glass (cols x rows below the springing, a fan in the head) and a frame with mullions.
export function archWin(K, f, s0, y0, s1, ys, yc, o = {}) {
  const { B } = K, P = f.P, dep = o.dep ?? 0.24, wb = o.wall, su = o.su ?? 1, sv = o.sv ?? 1, rv = o.reveal ?? wb, fr = o.frame ?? B.frame, fw = o.fw ?? 0.07;
  const c = (s0 + s1) / 2, hw = (s1 - s0) / 2, A = arcPts(c, hw, ys, yc, o.n ?? 10), gz = -dep + 0.02;
  for (let i = 0; i + 1 < A.length; i++) { // spandrel infill up to yc
    const [sa, ya] = A[i], [sb, yb] = A[i + 1];
    if (wb) wb.q(P(sa, ya, 0), P(sb, yb, 0), P(sb, yc, 0), P(sa, yc, 0), 1, 1, [[sa * su, ya * sv], [sb * su, yb * sv], [sb * su, yc * sv], [sa * su, yc * sv]]);
    rv.q(P(sa, ya, 0), P(sb, yb, 0), P(sb, yb, -dep), P(sa, ya, -dep), 1, 1); // arched soffit
  }
  rv.q(P(s0, y0, 0), P(s0, y0, -dep), P(s0, ys, -dep), P(s0, ys, 0), 1, 1); rv.q(P(s1, y0, -dep), P(s1, y0, 0), P(s1, ys, 0), P(s1, ys, -dep), 1, 1);
  rv.q(P(s0, y0, -dep), P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, -dep), 1, 1);
  const cols = o.cols ?? 2, rows = o.rows ?? [], xs = Array.from({ length: cols + 1 }, (_, i) => s0 + ((s1 - s0) * i) / cols), yy = [y0, ...rows, ys];
  for (let i = 0; i < cols; i++) for (let j = 0; j + 1 < yy.length; j++) K.pane(f, xs[i], yy[j], xs[i + 1], yy[j + 1], -dep + 0.01, { tint: o.tint, blinds: o.blinds ?? 0.3 });
  const gc = K.gcol(o.tint); // head: one fan of glass from the springing line centre
  for (let i = 0; i + 1 < A.length; i++) { const [sa, ya] = A[i], [sb, yb] = A[i + 1]; let t = [P(c, ys, -dep + 0.01), P(sb, yb, -dep + 0.01), P(sa, ya, -dep + 0.01)]; B.glass.tri(...t, [0, 0], [1, 0], [0, 1], gc); }
  if (fw > 0) {
    const fb = (a0, b0, a1, b1) => K.quad(fr, f, a0, b0, a1, b1, gz + 0.05);
    fb(s0, y0, s1, y0 + fw); fb(s0, y0, s0 + fw, ys); fb(s1 - fw, y0, s1, ys); fb(s0, ys - fw / 2, s1, ys + fw / 2);
    for (const y of rows) fb(s0, y - fw / 2, s1, y + fw / 2);
    for (let i = 1; i < cols; i++) { const s = xs[i]; fb(s - fw / 2, y0, s + fw / 2, arcY(c, hw, ys, yc, s) - 0.02); }
    for (let i = 0; i + 1 < A.length; i++) { // arched frame band
      const [sa, ya, ta] = A[i], [sb, yb, tb] = A[i + 1], ia = [sa - Math.sin(ta) * fw, ya - Math.cos(ta) * fw], ib = [sb - Math.sin(tb) * fw, yb - Math.cos(tb) * fw];
      fr.q(P(sa, ya, gz + 0.05), P(sb, yb, gz + 0.05), P(ib[0], ib[1], gz + 0.05), P(ia[0], ia[1], gz + 0.05), 1, 1);
    }
  }
  return A;
}

// stone voussoir band proud of the wall following an arc (wd wide, proud o), with an optional keystone
export function archBand(K, f, buf, c, hw, ys, yc, wd = 0.3, o = 0.05, { key = 0, n = 10 } = {}) {
  const P = f.P, A = arcPts(c, hw, ys, yc, n), Ao = arcPts(c, hw, ys, yc, n, wd);
  for (let i = 0; i + 1 < A.length; i++) {
    const [sa, ya] = A[i], [sb, yb] = A[i + 1], [qa, za] = Ao[i], [qb, zb] = Ao[i + 1];
    buf.q(P(sa, ya, o), P(sb, yb, o), P(qb, zb, o), P(qa, za, o), 1, 1);
    buf.q(P(qa, za, 0), P(qb, zb, 0), P(qb, zb, o), P(qa, za, o), 1, 1); // outer edge
  }
  if (key) { const yk = A[(A.length - 1) / 2 | 0][1]; K.blk(buf, f, c - key / 2, yk - 0.12, c + key / 2, yk + wd + 0.12, 0, o + 0.05); }
}

// recessed panel: the wall must have the hole; inner face at -dep in `inner`, reveals in `rev`
export function recess(K, f, s0, y0, s1, y1, dep, inner, rev, su = 1, sv = 1) {
  const P = f.P;
  inner.q(P(s0, y0, -dep), P(s1, y0, -dep), P(s1, y1, -dep), P(s0, y1, -dep), 1, 1, [[s0 * su, y0 * sv], [s1 * su, y0 * sv], [s1 * su, y1 * sv], [s0 * su, y1 * sv]]);
  rev.q(P(s0, y0, 0), P(s0, y0, -dep), P(s0, y1, -dep), P(s0, y1, 0), 1, 1); rev.q(P(s1, y0, -dep), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, -dep), 1, 1);
  rev.q(P(s0, y1, 0), P(s0, y1, -dep), P(s1, y1, -dep), P(s1, y1, 0), 1, 1); rev.q(P(s0, y0, -dep), P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, -dep), 1, 1);
}

// a row of modillion blocks (or dentils) along a face between s0 and s1
export function blocks(K, f, buf, s0, s1, y0, y1, o0, o1, step, w) {
  const n = Math.max(1, Math.floor((s1 - s0 - w) / step)), st = (s0 + s1) / 2 - (n * step) / 2;
  for (let i = 0; i <= n; i++) { const s = st + i * step; K.blk(buf, f, s - w / 2, y0, s + w / 2, y1, o0, o1); }
}

// two roof slopes over a bar u0..u1 (local), walls at v0 and v1, with no end planes (the ends run into hipped cross wings). W = roof height
// at the wall line, k slope, ov eave overhang, soffit + fascia of height fh along both long sides.
export function slopes(K, L, u0, u1, v0, v1, W, k, { ov = 0.9, fh = 0.4, roof = 'roof', soffit = 'soffit', fascia = 'fascia', far = true } = {}) {
  const { B, F } = K, vm = (v0 + v1) / 2, yr = W + (vm - v0) * k, yo = W - ov * k, ys = yo - fh, sec = Math.hypot(1, k);
  const P3 = (u, v, y) => { const p = L(u, v); return [p[0], y, p[1]]; };
  for (const [va, sg] of [[v0, -1], [v1, 1]]) {
    const ve = va + sg * ov; let q = [P3(u0, ve, yo), P3(u1, ve, yo), P3(u1, vm, yr), P3(u0, vm, yr)];
    const sl = Math.abs(vm - ve) * sec, uv = [[u0 * 0.2, 0], [u1 * 0.2, 0], [u1 * 0.2, sl * 0.2], [u0 * 0.2, sl * 0.2]];
    let U = uv; if (upN(q[0], q[1], q[2]) < 0) { q = [q[1], q[0], q[3], q[2]]; U = [uv[1], uv[0], uv[3], uv[2]]; }
    B[roof].q(...q, 1, 1, U); if (far) F[roof].q(...q, 1, 1, U);
    let s = [P3(u0, va, ys), P3(u1, va, ys), P3(u1, ve, ys), P3(u0, ve, ys)]; if (upN(s[0], s[1], s[2]) > 0) s = [s[1], s[0], s[3], s[2]];
    B[soffit].q(...s, 0.5, 0.5);
    B[fascia].q(P3(u0, ve, ys), P3(u1, ve, ys), P3(u1, ve, yo + 0.04), P3(u0, ve, yo + 0.04), 1, 1);
  }
  return { yo, ys, yr };
}

// pitched gable roof over the rectangle u0..u1 x v0..v1 (local) with the ridge along `ax` ('u' or 'v'); eave y, ridge yr, overhang ov;
// gable triangles in `gable` buf (null = none). Returns nothing; used for small pediment and porch roofs.
export function gableRoof(K, L, u0, v0, u1, v1, ax, y, yr, { ov = 0.3, roof = 'roof', gable = null, far = false, su = 1, sv = 1 } = {}) {
  const { B, F } = K, P3 = (u, v, h) => { const p = L(u, v); return [p[0], h, p[1]]; };
  const quads = [];
  if (ax === 'u') { const vm = (v0 + v1) / 2, yo = y - ov * (yr - y) / (vm - v0); quads.push([P3(u0 - ov, v0 - ov, yo), P3(u1 + ov, v0 - ov, yo), P3(u1 + ov, vm, yr), P3(u0 - ov, vm, yr)], [P3(u1 + ov, v1 + ov, yo), P3(u0 - ov, v1 + ov, yo), P3(u0 - ov, vm, yr), P3(u1 + ov, vm, yr)]);
    if (gable) for (const u of [u0, u1]) gable.tri(P3(u, v0, y), P3(u, v1, y), P3(u, vm, yr), [v0 * su, y * sv], [v1 * su, y * sv], [vm * su, yr * sv]); }
  else { const um = (u0 + u1) / 2, yo = y - ov * (yr - y) / (um - u0); quads.push([P3(u0 - ov, v1 + ov, yo), P3(u0 - ov, v0 - ov, yo), P3(um, v0 - ov, yr), P3(um, v1 + ov, yr)], [P3(u1 + ov, v0 - ov, yo), P3(u1 + ov, v1 + ov, yo), P3(um, v1 + ov, yr), P3(um, v0 - ov, yr)]);
    if (gable) for (const v of [v0, v1]) gable.tri(P3(u0, v, y), P3(u1, v, y), P3(um, v, yr), [u0 * su, y * sv], [u1 * su, y * sv], [um * su, yr * sv]); }
  for (let q of quads) { if (upN(q[0], q[1], q[2]) < 0) q = [q[1], q[0], q[3], q[2]]; B[roof].q(...q, 0.25, 0.25); if (far) F[roof].q(...q, 0.25, 0.25); }
}

// shallow lit lobby behind an entrance on face f between s0..s1 at floor y0: polished floor, warm walls, ceiling with light panels, a
// second door pair at the back (needs mats lobbyF, lobbyW, lobbyC, lamp, bronze)
export function lobby(K, f, s0, s1, y0, D = 4.5, h = 3.4) {
  const { B } = K, a = s0 + 0.1, b = s1 - 0.1;
  K.fillPoly(B.lobbyF, [f.P(a, 0, -0.3), f.P(b, 0, -0.3), f.P(b, 0, -D), f.P(a, 0, -D)].map((p) => [p[0], p[2]]), y0 + 0.01, 0.4);
  K.blk(B.lobbyW, f, a - 0.6, y0, b + 0.6, y0 + h, -D - 0.1, -D);
  for (const s of [a - 0.6, b + 0.5]) K.blk(B.lobbyW, f, s, y0, s + 0.1, y0 + h, -D, -0.3);
  K.blk(B.lobbyC, f, a - 0.6, y0 + h - 0.1, b + 0.6, y0 + h, -D, -0.3);
  const c = (a + b) / 2;
  for (const o of [-1.2, -2.6, -3.9]) if (o > -D + 0.3) K.blk(B.lamp, f, c - 0.35, y0 + h - 0.13, c + 0.35, y0 + h - 0.1, o - 0.3, o + 0.3);
  K.blk(B.bronze, f, c - 1.0, y0, c + 1.0, y0 + 2.5, -D + 0.02, -D + 0.06); K.blk(B.lobbyC, f, c - 0.85, y0 + 0.1, c + 0.85, y0 + 2.35, -D + 0.06, -D + 0.07);
}

// Purdue black iron mall fence (fl-9405973252): square posts with a ball finial every ~2.9 m, three round rails (low, middle, top).
// pts [[x,z]...] along the line at ground y (module frame); buf defaults to the kit's iron.
export function ironFence(K, pts, { h = 1.05, rails = [0.2, 0.62, 1.0], step = 2.9, y = 0, buf } = {}) {
  const b = buf ?? K.B.iron;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [cx, cz] = pts[i + 1], L = Math.hypot(cx - ax, cz - az), n = Math.max(1, Math.round(L / step)), a = Math.atan2(cz - az, cx - ax);
    for (const r of rails) tube(b, [ax, y + r, az], [cx, y + r, cz], r === rails[rails.length - 1] ? 0.022 : 0.017, 5);
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n, x = ax + (cx - ax) * t, z = az + (cz - az) * t;
      K.obox(b, x, z, a, 0.04, 0.04, y, y + h + 0.06);
      K.cyl(b, x, z, 0.055, y + h + 0.06, y + h + 0.1, 6); K.cyl(b, x, z, 0.05, y + h + 0.1, y + h + 0.17, 6, 0.012);
    }
  }
}
