// academic-core draw-call packing for the named-building modules (perf pass, no visual change): before a Kit is turned into
// meshes, every bucket whose material is a plain untextured MeshStandardMaterial (no maps, not transparent, not emissive, no
// shader hooks, not glass) is grouped with the buckets whose material has exactly the same finish (side, roughness,
// metalness, envMapIntensity, ...), and each group becomes one vertex-coloured mesh. Colour moves from the material into the
// vertices (white material x vertex colour = the same colour), so the render is unchanged; only the draw count drops.
// Lives in lib/ so the hotspot glob skips it.
import { Buf } from './common.js';

const own = (m, k) => Object.prototype.hasOwnProperty.call(m, k);
function plain(m) {
  if (!m || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.vertexColors || m.transparent || m.opacity !== 1 || m.alphaTest) return false;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap', 'bumpMap', 'displacementMap', 'envMap', 'lightMap']) if (m[k]) return false;
  if (m.emissive && m.emissive.getHex() !== 0) return false;
  if (own(m, 'onBeforeCompile') || own(m, 'customProgramCacheKey') || (m.defines && Object.keys(m.defines).length)) return false;
  if (/glass|lamp|light|lit/i.test(m.name || '') || m.userData?.noPack || m.wireframe || m.flatShading) return false;
  return true;
}
const finish = (m) => [m.side, m.roughness, m.metalness, m.envMapIntensity, m.polygonOffset, m.polygonOffsetFactor, m.depthWrite, m.depthTest, m.fog, m.toneMapped, m.shadowSide].join('|');

const CACHE = new Map(); // finish key -> shared vertex-colour material
/** pack the plain buckets of each kit in place (call right before kit.group()) */
export function packPlain(...kits) {
  for (const kit of kits) {
    if (!kit || !kit.B) continue;
    const groups = new Map();
    for (const [name, b] of Object.entries(kit.B)) {
      if (!b.tris || b.c || !plain(b.mat)) continue;
      const k = finish(b.mat); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(name);
    }
    let gi = 0;
    for (const [k, names] of groups) {
      if (names.length < 2) continue;
      if (!CACHE.has(k)) { const m = kit.B[names[0]].mat.clone(); m.color.setRGB(1, 1, 1); m.vertexColors = true; m.name = 'ac_pack_' + CACHE.size; CACHE.set(k, m); }
      const dst = new Buf(CACHE.get(k), true);
      for (const name of names) {
        const s = kit.B[name], c = s.mat.color, nv = s.p.length / 3;
        for (let i = 0; i < s.p.length; i++) dst.p.push(s.p[i]);
        for (let i = 0; i < s.n.length; i++) dst.n.push(s.n[i]);
        for (let i = 0; i < s.uv.length; i++) dst.uv.push(s.uv[i]);
        for (let i = 0; i < nv; i++) dst.c.push(c.r, c.g, c.b);
        dst.tris += s.tris; delete kit.B[name];
      }
      kit.B['pack:' + gi++] = dst;
    }
  }
}
