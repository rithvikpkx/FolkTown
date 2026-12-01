// Pack the Blender statue exports (/tmp/g7s/out/statue-{near,far}.glb) into meshopt-compressed GLBs for the web.
// usage: node tools/g7-statue-pack.mjs [inDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const pn = path.join(here, '..', 'node_modules', '.pnpm');
const req = createRequire(import.meta.url);
const pick = (pre, name) => path.join(pn, fs.readdirSync(pn).filter((d) => d.startsWith(pre)).sort().pop(), 'node_modules', name);
const { NodeIO } = req(pick('@gltf-transform+core@', '@gltf-transform/core'));
const { ALL_EXTENSIONS } = req(pick('@gltf-transform+extensions@', '@gltf-transform/extensions'));
const { weld, dedup, prune, quantize, meshopt, join, flatten } = req(pick('@gltf-transform+functions@', '@gltf-transform/functions'));
const { MeshoptEncoder, MeshoptDecoder } = await import(pick('meshoptimizer@1.3', 'meshoptimizer') + '/index.js');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;

const IN = process.argv[2] || '/tmp/g7s/out';
const OUT = path.join(here, '..', 'packages', 'saltline', 'public', 'campus', 'hifi', 'props-statue');
fs.mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const [src, dst] of [['statue-near.glb', 'statue.glb'], ['statue-far.glb', 'statue-far.glb']]) {
  const doc = await io.read(path.join(IN, src));
  await doc.transform(dedup(), flatten(), join(), weld(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  await io.write(path.join(OUT, dst), doc);
  console.log(dst, 'tris', tris, 'meshes', doc.getRoot().listMeshes().length, 'bytes', fs.statSync(path.join(OUT, dst)).size);
}
