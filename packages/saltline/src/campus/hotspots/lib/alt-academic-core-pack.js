// academic-core draw-call packing (perf pass, no visual change): before a Kit is turned into meshes, every bucket whose
// material is a plain untextured MeshStandardMaterial (no maps, not transparent, not emissive, no shader hooks, not glass) is
// grouped with the other plain buckets that share its render state (side, envMapIntensity, polygon offset, depth flags), and
// each group becomes ONE mesh. Colour moves into vertex colours and roughness/metalness into a per-vertex attribute that a
// small shader hook reads in place of the material uniforms, so every surface keeps its exact colour and finish; only the
// draw count drops. Buckets whose names match a skip pattern (a RegExp argument, e.g. the module's no-shadow names) are left
// alone so name-based castShadow rules after Kit.group() still apply. Lives in lib/ so the hotspot glob skips it.
import { Float32BufferAttribute } from 'three';
import { Buf } from './common.js';

const own = (m, k) => Object.prototype.hasOwnProperty.call(m, k);
function plain(m) {
  if (!m || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.vertexColors || m.transparent || m.opacity !== 1 || m.alphaTest) return false;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap', 'bumpMap', 'displacementMap', 'envMap', 'lightMap']) if (m[k]) return false;
  if (m.emissive && m.emissive.getHex() !== 0) return false;
  if (own(m, 'onBeforeCompile') || own(m, 'customProgramCacheKey') || (m.defines && Object.keys(m.defines).some((k) => k !== 'STANDARD'))) return false; // every MeshStandardMaterial has STANDARD
  if (/glass|lamp|light|lit/i.test(m.name || '') || m.userData?.noPack || m.wireframe || m.flatShading) return false;
  return true;
}
// render state that cannot vary per vertex (roughness and metalness can: they go in the acRM attribute)
const state = (m) => [m.side, m.envMapIntensity, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.depthWrite, m.depthTest, m.fog, m.toneMapped, m.shadowSide].join('|');

function rmHook(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 acRM;\nvarying vec2 vAcRM;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcRM = acRM;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vAcRM;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vAcRM.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vAcRM.y;');
}
const CACHE = new Map(); // state key -> shared vertex-colour + per-vertex roughness/metalness material
function packMat(src, key) {
  if (!CACHE.has(key)) {
    const m = src.clone(); m.color.setRGB(1, 1, 1); m.vertexColors = true; m.roughness = 1; m.metalness = 1; m.name = 'ac_pack_' + CACHE.size;
    m.onBeforeCompile = rmHook; m.customProgramCacheKey = () => 'ac_pack_rm';
    CACHE.set(key, m);
  }
  return CACHE.get(key);
}
class RMBuf extends Buf {
  constructor(mat) { super(mat, true); this.rm = []; }
  mesh() { const m = super.mesh(); m.geometry.setAttribute('acRM', new Float32BufferAttribute(this.rm, 2)); return m; }
}

/** pack the plain buckets of each kit in place (call right before kit.group()); a RegExp argument = bucket names to leave alone */
export function packPlain(...args) {
  const skip = args.find((a) => a instanceof RegExp);
  for (const kit of args) {
    if (!kit || !kit.B || kit instanceof RegExp) continue;
    const groups = new Map();
    for (const [name, b] of Object.entries(kit.B)) {
      if (!b.tris || b.c || (skip && skip.test(name)) || !plain(b.mat)) continue;
      const k = state(b.mat); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(name);
    }
    let gi = 0;
    for (const [k, names] of groups) {
      if (names.length < 2) continue;
      const dst = new RMBuf(packMat(kit.B[names[0]].mat, k));
      for (const name of names) {
        const s = kit.B[name], c = s.mat.color, r = s.mat.roughness, mt = s.mat.metalness, nv = s.p.length / 3;
        for (let i = 0; i < s.p.length; i++) dst.p.push(s.p[i]);
        for (let i = 0; i < s.n.length; i++) dst.n.push(s.n[i]);
        for (let i = 0; i < s.uv.length; i++) dst.uv.push(s.uv[i]);
        for (let i = 0; i < nv; i++) { dst.c.push(c.r, c.g, c.b); dst.rm.push(r, mt); }
        dst.tris += s.tris; delete kit.B[name];
      }
      kit.B['pack:' + gi++] = dst;
    }
  }
}
