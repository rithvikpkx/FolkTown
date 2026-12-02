// Quick GLB preview: node glbpreview.mjs in.glb out.png  (side view + top view, textured, z-buffered)
// Ignores node transforms (fine for single-node GLBs from ac2glb.py).
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const sharp = require(process.env.SHARP || "sharp");
const [, , src, dst] = process.argv;
const b = fs.readFileSync(src);
const jl = b.readUInt32LE(12);
const g = JSON.parse(b.subarray(20, 20 + jl).toString());
const bin = b.subarray(20 + jl + 8);
const acc = (i) => {
  const a = g.accessors[i], v = g.bufferViews[a.bufferView];
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
  const T = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : Uint32Array;
  return { n, d: new T(bin.buffer.slice(bin.byteOffset + v.byteOffset + (a.byteOffset || 0), bin.byteOffset + v.byteOffset + (a.byteOffset || 0) + a.count * n * T.BYTES_PER_ELEMENT)) };
};
const texs = [];
for (const t of g.textures || []) {
  const im = g.images[t.source], v = g.bufferViews[im.bufferView];
  const { data, info } = await sharp(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  texs.push({ data, w: info.width, h: info.height });
}
const tris = [];
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (const p of g.meshes[0].primitives) {
  const P = acc(p.attributes.POSITION).d, N = acc(p.attributes.NORMAL).d;
  const UV = p.attributes.TEXCOORD_0 != null ? acc(p.attributes.TEXCOORD_0).d : null;
  const m = g.materials[p.material], pbr = m.pbrMetallicRoughness;
  const tex = pbr.baseColorTexture ? texs[pbr.baseColorTexture.index] : null;
  const col = pbr.baseColorFactor || [1, 1, 1, 1];
  const cnt = P.length / 3;
  for (let i = 0; i < cnt; i += 3) {
    const t = [];
    for (let k = 0; k < 3; k++) {
      const j = i + k;
      t.push({ p: [P[3 * j], P[3 * j + 1], P[3 * j + 2]], n: [N[3 * j], N[3 * j + 1], N[3 * j + 2]], uv: UV ? [UV[2 * j], UV[2 * j + 1]] : [0, 0] });
      for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], P[3 * j + c]); hi[c] = Math.max(hi[c], P[3 * j + c]); }
    }
    tris.push({ t, tex, col });
  }
}
const W = 900, H = 900, img = Buffer.alloc(W * H * 3, 235);
const views = [
  { name: "side", ox: 0, oy: 0, u: (p) => p[0], v: (p) => p[1], z: (p) => p[2] },
  { name: "top", ox: 0, oy: 450, u: (p) => p[0], v: (p) => -p[2], z: (p) => p[1] },
  { name: "front", ox: 450, oy: 0, u: (p) => p[2], v: (p) => p[1], z: (p) => -p[0] },
  { name: "persp", ox: 450, oy: 450, u: (p) => 0.7 * p[0] + 0.7 * p[2], v: (p) => p[1] + 0.35 * (p[0] - p[2]) * 0.7, z: (p) => -0.7 * p[0] + 0.7 * p[2] + 0.3 * p[1] },
];
const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 1.15;
const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, cz = (lo[2] + hi[2]) / 2;
const L = [0.4, 0.8, 0.45];
for (const V of views) {
  const zb = new Float32Array(450 * 450).fill(-1e9);
  const s = 450 / ext;
  const proj = (p) => { const q = [p[0] - cx, p[1] - cy, p[2] - cz]; return [225 + V.u(q) * s, 225 - V.v(q) * s, V.z(q)]; };
  for (const { t, tex, col } of tris) {
    const a = proj(t[0].p), bq = proj(t[1].p), c = proj(t[2].p);
    const area = (bq[0] - a[0]) * (c[1] - a[1]) - (bq[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], bq[0], c[0]))), x1 = Math.min(449, Math.ceil(Math.max(a[0], bq[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], bq[1], c[1]))), y1 = Math.min(449, Math.ceil(Math.max(a[1], bq[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((bq[0] - px) * (c[1] - py) - (bq[1] - py) * (c[0] - px)) / area;
      const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * a[2] + w1 * bq[2] + w2 * c[2];
      const zi = y * 450 + x;
      if (z <= zb[zi]) continue;
      let r = col[0], gg = col[1], bb = col[2];
      if (tex) {
        let u = w0 * t[0].uv[0] + w1 * t[1].uv[0] + w2 * t[2].uv[0], v = w0 * t[0].uv[1] + w1 * t[1].uv[1] + w2 * t[2].uv[1];
        u -= Math.floor(u); v -= Math.floor(v);
        const ti = (Math.min(tex.h - 1, Math.floor(v * tex.h)) * tex.w + Math.min(tex.w - 1, Math.floor(u * tex.w))) * 4;
        if (tex.data[ti + 3] < 100) continue;
        r *= tex.data[ti] / 255; gg *= tex.data[ti + 1] / 255; bb *= tex.data[ti + 2] / 255;
      }
      zb[zi] = z;
      const n = [0, 1, 2].map((k) => w0 * t[0].n[k] + w1 * t[1].n[k] + w2 * t[2].n[k]);
      const nl = Math.hypot(...n) || 1;
      const sh = 0.45 + 0.55 * Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / nl);
      const o = ((V.oy + y) * W + V.ox + x) * 3;
      img[o] = Math.min(255, r * sh * 255); img[o + 1] = Math.min(255, gg * sh * 255); img[o + 2] = Math.min(255, bb * sh * 255);
    }
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(dst);
console.log("wrote", dst, tris.length, "tris");
