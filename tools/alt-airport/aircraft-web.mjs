// Make a web-ready parked-aircraft/vehicle GLB: bake transforms, put wheels on y=0, centre X/Z on the bbox,
// optionally simplify, webp textures <= 1024 px, join to one mesh per material, quantize + meshopt (the same
// compression props-statue uses; load with GLTFLoader + setMeshoptDecoder, EXT_texture_webp is native in three).
// usage: node tools/alt-airport/aircraft-web.mjs in.glb out.glb [--ratio 0.25] [--error 0.002] [--tex 1024] [--yaw180]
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
const F = req(pick('@gltf-transform+functions@', '@gltf-transform/functions'));
const sharp = req(pick('sharp@', 'sharp'));
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await import(pick('meshoptimizer@1.3', 'meshoptimizer') + '/index.js');
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;

const args = process.argv.slice(2);
const [inp, out] = args;
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const ratio = Number(opt('ratio', '1')), error = Number(opt('error', '0.001')), texSize = Number(opt('tex', '1024'));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(inp);
const root = doc.getRoot();
await doc.transform(F.dedup(), F.flatten());
// bake world transforms into vertices
for (const node of root.listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  const m = node.getWorldMatrix();
  const isId = m.every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-9);
  if (!isId) { F.transformMesh(mesh, m); node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  for (let p = node.getParentNode(); p; p = p.getParentNode()) p.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
  const P = p.getAttribute('POSITION');
  for (let i = 0; i < P.getCount(); i++) { const v = P.getElement(i, []); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } }
}
const off = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2];
const yaw = args.includes('--yaw180');
const done = new Set();
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
  for (const [sem, acc] of [['POSITION', p.getAttribute('POSITION')], ['NORMAL', p.getAttribute('NORMAL')]]) {
    if (!acc || done.has(acc)) continue; done.add(acc);
    for (let i = 0; i < acc.getCount(); i++) {
      const v = acc.getElement(i, []);
      if (sem === 'POSITION') { v[0] += off[0]; v[1] += off[1]; v[2] += off[2]; }
      if (yaw) { v[0] = -v[0]; v[2] = -v[2]; }
      acc.setElement(i, v);
    }
  }
}
const steps = [F.join({ keepNamed: false }), F.weld({})];
if (ratio < 1) steps.push(F.simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: false }));
steps.push(F.prune(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texSize, texSize], quality: 85 }));
await doc.transform(...steps);
let tris = 0;
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
await doc.transform(F.quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }), F.meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
fs.mkdirSync(path.dirname(out), { recursive: true });
await io.write(out, doc);
const size = hi.map((h, k) => +(h - lo[k]).toFixed(3));
console.log(JSON.stringify({ out, tris, meshes: root.listMeshes().length, prims: root.listMeshes().reduce((a, m) => a + m.listPrimitives().length, 0), size_xyz: size, bbox_min: [-size[0] / 2, 0, -size[2] / 2].map((x) => +x.toFixed(3)), bbox_max: [size[0] / 2, size[1], size[2] / 2].map((x) => +x.toFixed(3)), bytes: fs.statSync(out).size }));
