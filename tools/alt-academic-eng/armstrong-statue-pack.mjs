// Pack the Armstrong statue figure (tools/alt-academic-eng/armstrong-statue.py -> data/raw/alt-academic-eng/arms-statue/out/statue-near.glb)
// into meshopt-compressed web GLBs: public/campus/hifi/arms/statue.glb (near, as built, <= 40k tris) and statue-far.glb (meshopt
// simplifier, <= 2k tris). Same pipeline as tools/g7-statue-pack.mjs plus simplify for the far LOD.
// usage: node tools/alt-academic-eng/armstrong-statue-pack.mjs [inDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const pn = path.join(root, 'node_modules', '.pnpm');
const req = createRequire(import.meta.url);
const pick = (pre, name) => path.join(pn, fs.readdirSync(pn).filter((d) => d.startsWith(pre)).sort().pop(), 'node_modules', name);
const { NodeIO } = req(pick('@gltf-transform+core@', '@gltf-transform/core'));
const { ALL_EXTENSIONS } = req(pick('@gltf-transform+extensions@', '@gltf-transform/extensions'));
const { weld, dedup, prune, quantize, meshopt, join, flatten, simplify } = req(pick('@gltf-transform+functions@', '@gltf-transform/functions'));
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await import(pick('meshoptimizer@1.3', 'meshoptimizer') + '/index.js');
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;

const IN = process.argv[2] || path.join(root, 'data/raw/alt-academic-eng/arms-statue/out');
const OUT = path.join(root, 'packages', 'saltline', 'public', 'campus', 'hifi', 'arms');
fs.mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const FAR_TRIS = Number(process.env.FAR_TRIS || 1900);
const count = (doc) => { let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; return t; };
for (const [dst, far] of [['statue.glb', false], ['statue-far.glb', true]]) {
  const doc = await io.read(path.join(IN, 'statue-near.glb'));
  await doc.transform(dedup(), flatten(), join({ keepNamed: false }), weld());
  if (far) {
    // books + figure are joined; iterate the ratio until under budget
    const t0 = count(doc); let ratio = FAR_TRIS / t0, err = 0.01;
    for (let k = 0; k < 8; k++) {
      const d2 = await io.readBinary(await io.writeBinary(doc));
      await d2.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: err, lockBorder: false }));
      const t = count(d2);
      if (t <= FAR_TRIS) { await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: err, lockBorder: false })); break; }
      err *= 2; ratio *= 0.85;
    }
  }
  await doc.transform(prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(path.join(OUT, dst), doc);
  console.log(dst, 'tris', count(doc), 'meshes', doc.getRoot().listMeshes().length, 'bytes', fs.statSync(path.join(OUT, dst)).size);
}
