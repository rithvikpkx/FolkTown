// Hi-res GLB preview that also reads meshopt/quantized/webp GLBs (decodes with gltf-transform, bakes node
// transforms, joins everything). usage: node tools/alt-airport/glbpreview-hi.mjs in.glb out.png [size=1600]
// Views: side (from +Z, nose -X left), front (from -X), top, 3/4. Prints bbox + tris. Ground grid line at y=0.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const pn = path.join(here, '..', '..', 'node_modules', '.pnpm');
const req = createRequire(import.meta.url);
const pick = (pre, name) => path.join(pn, fs.readdirSync(pn).filter((d) => d.startsWith(pre)).sort().pop(), 'node_modules', name);
const { NodeIO } = req(pick('@gltf-transform+core@', '@gltf-transform/core'));
const { ALL_EXTENSIONS } = req(pick('@gltf-transform+extensions@', '@gltf-transform/extensions'));
const sharp = req(pick('sharp@', 'sharp'));
const { MeshoptDecoder } = await import(pick('meshoptimizer@1.3', 'meshoptimizer') + '/index.js');
await MeshoptDecoder.ready;
const [, , src, dst, sz = '1600'] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
const texCache = new Map();
async function texOf(t) {
  if (!t) return null;
  if (!texCache.has(t)) {
    const { data, info } = await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    texCache.set(t, { data, w: info.width, h: info.height });
  }
  return texCache.get(t);
}
const tris = [];
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
const mul = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
const nodes = [];
(doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0]).traverse((n) => { if (n.getMesh()) nodes.push(n); });
for (const node of nodes) {
  const M = node.getWorldMatrix();
  for (const p of node.getMesh().listPrimitives()) {
    const mat = p.getMaterial();
    const tex = await texOf(mat && mat.getBaseColorTexture());
    const col = mat ? mat.getBaseColorFactor() : [1, 1, 1, 1];
    const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), T = p.getAttribute('TEXCOORD_0'), I = p.getIndices();
    const n = I ? I.getCount() : P.getCount();
    const v = (i) => { const j = I ? I.getScalar(i) : i; const a = P.getElement(j, []), b = N ? N.getElement(j, []) : [0, 1, 0]; return { p: mul(M, a[0], a[1], a[2], 1), n: mul(M, b[0], b[1], b[2], 0), uv: T ? T.getElement(j, []) : [0, 0] }; };
    for (let i = 0; i < n; i += 3) {
      const t = [v(i), v(i + 1), v(i + 2)];
      for (const q of t) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], q.p[c]); hi[c] = Math.max(hi[c], q.p[c]); }
      tris.push({ t, tex, col, blend: mat && mat.getAlphaMode() === 'BLEND' });
    }
  }
}
const S = Number(sz), h = S / 2;
const W = S, H = S, img = Buffer.alloc(W * H * 3, 235);
const views = [
  { ox: 0, oy: 0, u: (p) => p[0], v: (p) => p[1], z: (p) => p[2] },
  { ox: 0, oy: h, u: (p) => p[0], v: (p) => -p[2], z: (p) => p[1] },
  { ox: h, oy: 0, u: (p) => p[2], v: (p) => p[1], z: (p) => -p[0] },
  { ox: h, oy: h, u: (p) => 0.7 * p[0] + 0.7 * p[2], v: (p) => p[1] + 0.35 * (p[0] - p[2]) * 0.7, z: (p) => -0.7 * p[0] + 0.7 * p[2] + 0.3 * p[1] },
];
const ext = Math.max(hi[0] - lo[0], hi[2] - lo[2]) * 1.08;
const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, cz = (lo[2] + hi[2]) / 2;
const L = [0.4, 0.8, 0.45];
for (const V of views) {
  const zb = new Float32Array(h * h).fill(-1e9);
  const s = h / ext;
  const proj = (p) => { const q = [p[0] - cx, p[1] - cy, p[2] - cz]; return [h / 2 + V.u(q) * s, h / 2 - V.v(q) * s, V.z(q)]; };
  // ground line (y=0) in side/front views
  if (V.oy === 0) { const gy = Math.round(proj([cx, 0, cz])[1]); if (gy >= 0 && gy < h) for (let x = 0; x < h; x++) { const o = ((V.oy + gy) * W + V.ox + x) * 3; img[o] = 200; img[o + 1] = 120; img[o + 2] = 120; } }
  for (const pass of [false, true]) for (const { t, tex, col, blend } of tris) {
    if (blend !== pass) continue;
    const a = proj(t[0].p), bq = proj(t[1].p), c = proj(t[2].p);
    const area = (bq[0] - a[0]) * (c[1] - a[1]) - (bq[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], bq[0], c[0]))), x1 = Math.min(h - 1, Math.ceil(Math.max(a[0], bq[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], bq[1], c[1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], bq[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((bq[0] - px) * (c[1] - py) - (bq[1] - py) * (c[0] - px)) / area;
      const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * a[2] + w1 * bq[2] + w2 * c[2];
      const zi = y * h + x;
      if (z <= zb[zi]) continue;
      let r = col[0], gg = col[1], bb = col[2], al = col[3];
      if (tex) {
        let u = w0 * t[0].uv[0] + w1 * t[1].uv[0] + w2 * t[2].uv[0], v = w0 * t[0].uv[1] + w1 * t[1].uv[1] + w2 * t[2].uv[1];
        u -= Math.floor(u); v -= Math.floor(v);
        const ti = (Math.min(tex.h - 1, Math.floor(v * tex.h)) * tex.w + Math.min(tex.w - 1, Math.floor(u * tex.w))) * 4;
        if (!blend && tex.data[ti + 3] < 100) continue;
        r *= tex.data[ti] / 255; gg *= tex.data[ti + 1] / 255; bb *= tex.data[ti + 2] / 255; al *= tex.data[ti + 3] / 255;
      }
      if (!blend) zb[zi] = z;
      const n = [0, 1, 2].map((k) => w0 * t[0].n[k] + w1 * t[1].n[k] + w2 * t[2].n[k]);
      const nl = Math.hypot(...n) || 1;
      const sh = 0.45 + 0.55 * Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / nl);
      const o = ((V.oy + y) * W + V.ox + x) * 3;
      const A = blend ? al : 1;
      img[o] = img[o] * (1 - A) + A * Math.min(255, r * sh * 255); img[o + 1] = img[o + 1] * (1 - A) + A * Math.min(255, gg * sh * 255); img[o + 2] = img[o + 2] * (1 - A) + A * Math.min(255, bb * sh * 255);
    }
  }
}
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(dst);
console.log(JSON.stringify({ out: dst, tris: tris.length, bbox_min: lo.map((x) => +x.toFixed(3)), bbox_max: hi.map((x) => +x.toFixed(3)), bytes: fs.statSync(src).size }));
