// H2 planting helpers shared by brown.js and wetherill.js: a procedural small-leaf (yew/boxwood) texture, clipped hedges with
// chamfered tops, and smooth-shaded rounded shrub mounds (replace the kit's faceted cone clusters). Lives in lib/ (not a hotspot).
import { MeshStandardMaterial, DoubleSide, Color } from 'three';
import { cv, ctex, hasDOM } from './g3-southwest-kit.js';

// dense small-leaf canvas, seamless; base = mid leaf colour [r,g,b]
export function leafTexture({ seed = 5, base = [52, 78, 40], px = 256, n = 5200 } = {}) {
  if (!hasDOM) return null;
  const c = cv(px, px), g = c.getContext('2d');
  let s = seed >>> 0;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const col = (k, a = 1) => `rgba(${Math.min(255, base[0] * k) | 0},${Math.min(255, base[1] * k) | 0},${Math.min(255, base[2] * k) | 0},${a})`;
  g.fillStyle = col(0.42); g.fillRect(0, 0, px, px);
  const blot = (x, y, w, h, a, style) => {
    for (const dx of [-px, 0, px]) for (const dy of [-px, 0, px]) {
      const X = x + dx, Y = y + dy; if (X < -8 || X > px + 8 || Y < -8 || Y > px + 8) continue;
      g.save(); g.translate(X, Y); g.rotate(a); g.fillStyle = style; g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  };
  // shadowed clumps, then leaves lit from above (lighter toward the top of each clump)
  for (let i = 0; i < 70; i++) blot(r() * px, r() * px, 10 + r() * 16, 7 + r() * 10, r() * 3, col(0.3, 0.55));
  for (let i = 0; i < n; i++) {
    const k = 0.55 + r() * 0.8;
    blot(r() * px, r() * px, 1.6 + r() * 3.2, 0.9 + r() * 1.6, r() * Math.PI, col(k));
  }
  for (let i = 0; i < 260; i++) blot(r() * px, r() * px, 0.8 + r() * 1.4, 0.8 + r() * 1.4, 0, 'rgba(12,18,10,0.6)');
  return ctex(c);
}

export function leafMat(color = 0xffffff, opts = {}) {
  const map = leafTexture(opts);
  if (map) map.repeat.set(1 / (opts.span ?? 1.1), 1 / (opts.span ?? 1.1));
  return new MeshStandardMaterial({ side: DoubleSide, map, color: new Color(map ? color : 0x34502a), roughness: 0.95 });
}

// clipped hedge: axis-aligned box x0..x1, z0..z1 from y0 to y0+h, top edges chamfered by r (uv in metres)
export function hedge(K, name, x0, z0, x1, z1, y0, h, r = 0.12) {
  const B = K.b(name), yb = y0 + h - r, yt = y0 + h, p = (x, y, z) => [x, y, z];
  if (x1 - x0 < 2 * r + 0.02 || z1 - z0 < 2 * r + 0.02) { K.box(name, x0, y0, z0, x1, yt, z1, { skip: ['bottom'] }); return; }
  K.box(name, x0, y0, z0, x1, yb, z1, { skip: ['bottom', 'top'] });
  const c = r * 1.41;
  B.q(p(x0, yb, z1), p(x1, yb, z1), p(x1 - r, yt, z1 - r), p(x0 + r, yt, z1 - r), 1, 1, [[x0, yb], [x1, yb], [x1 - r, yb + c], [x0 + r, yb + c]]);
  B.q(p(x1, yb, z0), p(x0, yb, z0), p(x0 + r, yt, z0 + r), p(x1 - r, yt, z0 + r), 1, 1, [[-x1, yb], [-x0, yb], [-x0 - r, yb + c], [-x1 + r, yb + c]]);
  B.q(p(x1, yb, z1), p(x1, yb, z0), p(x1 - r, yt, z0 + r), p(x1 - r, yt, z1 - r), 1, 1, [[-z1, yb], [-z0, yb], [-z0 - r, yb + c], [-z1 + r, yb + c]]);
  B.q(p(x0, yb, z0), p(x0, yb, z1), p(x0 + r, yt, z1 - r), p(x0 + r, yt, z0 + r), 1, 1, [[z0, yb], [z1, yb], [z1 - r, yb + c], [z0 + r, yb + c]]);
  B.q(p(x0 + r, yt, z1 - r), p(x1 - r, yt, z1 - r), p(x1 - r, yt, z0 + r), p(x0 + r, yt, z0 + r), 1, 1, [[x0 + r, -z1 + r], [x1 - r, -z1 + r], [x1 - r, -z0 - r], [x0 + r, -z0 - r]]);
}

// rounded shrub mound: lumpy half-ellipsoid (radius rx, height h) with smooth normals; seg x rings quads
export function bush(K, name, cx, cz, y0, rx, h, seed = 1, { seg = 10, rings = 4, lump = 0.12, rz = rx } = {}) {
  const B = K.b(name);
  let s = (Math.round(seed * 9973) ^ 0x2545f491) >>> 0;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const amp = []; for (let i = 0; i < seg; i++) amp.push(1 + (r() - 0.5) * 2 * lump);
  const V = [], N = [];
  for (let j = 0; j <= rings; j++) {
    const phi = (j / rings) * (Math.PI / 2) * 0.98, cy = Math.cos(phi), sy = Math.sin(phi);
    const row = [], nrow = [];
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * Math.PI * 2, a = amp[i % seg] * (j === rings ? 1 : 1);
      const k = j === rings ? 0 : a;
      const x = cx + Math.cos(th) * rx * cy * k, z = cz + Math.sin(th) * rz * cy * k, y = y0 + h * (j === 0 ? 0 : sy) * (0.94 + 0.06 * a);
      row.push([x, y, z]);
      const nx = Math.cos(th) * cy / rx, nz = Math.sin(th) * cy / rz, ny = sy / h, l = Math.hypot(nx, ny, nz) || 1;
      nrow.push([nx / l, ny / l, nz / l]);
    }
    V.push(row); N.push(nrow);
  }
  const C = 2 * Math.PI * Math.max(rx, rz);
  const put = (j, i) => { const v = V[j][i], n = N[j][i]; B.p.push(v[0], v[1], v[2]); B.n.push(n[0], n[1], n[2]); B.uv.push((i / seg) * C, (j / rings) * h * 1.6); };
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    // counter-clockwise seen from outside
    put(j, i + 1); put(j, i); put(j + 1, i); B.tris++;
    if (j + 1 < rings) { put(j, i + 1); put(j + 1, i); put(j + 1, i + 1); B.tris++; }
  }
}

// row of overlapping mounds along x from x0 to x1 at z, for informal foundation planting
export function bushRow(K, name, x0, x1, z, y0, { pitch = 1.3, rx = 0.7, h = 0.8, seed = 1, rz = rx * 0.85 } = {}) {
  let i = 0;
  for (let x = x0 + rx * 0.8; x < x1 - rx * 0.5; x += pitch, i++) {
    const k = 0.85 + 0.3 * (((Math.sin((x + seed) * 12.9898) * 43758.5453) % 1 + 1) % 1);
    bush(K, name, x, z, y0, rx * k, h * k, seed * 31 + i, { rz: rz * k });
  }
}
