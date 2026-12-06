// Loader-level draw-call savings for hotspot modules (hotspots.js installOne). Two things, both generic and opt-out:
//
// 1. LOD pumps stop drawing. Many kits swap a module's near and far groups from a "pump": a 1 cm mesh with colorWrite off,
//    frustumCulled off, whose onBeforeRender flips near/far visibility by camera distance. That costs one real draw call per
//    pump per frame (three binds a program even for a mesh that writes nothing). createPumpDriver() takes such meshes off
//    every layer and calls their onBeforeRender itself, from the scene's onBeforeRender, once per render() with the same
//    camera, and only when the pump would have been drawn: it and all its ancestors visible, its layers matching the camera's,
//    the scene being rendered its root. The only difference: a flip now shows in the render that made it, not the next one.
//    ?pumps=0 turns it off.
//
// 2. Far groups are packed. A module's far group (whatever its kit calls it) is found by asking the pumps: every pump is called
//    once with a camera at the edge of the module's draw distance; objects that were hidden and are now shown are the far
//    groups. Then visibility is put back and the pumps are called with the real camera, so their state (hysteresis, tree
//    LOD caches) is what the first frame would have made it. Inside each far group, meshes with a plain untextured material
//    (plain(), the dp-kit / academic-core packPlain rule: opaque MeshStandardMaterial, no maps, not emissive, no shader hooks,
//    not glass/lamp, rough enough to have no reflection probe) are merged per render state (finish, shadows, render order,
//    layers) into one mesh with a shared vertex-colour material that takes colour, roughness and metalness per vertex
//    (packMat). The merged mesh lives in the far group, so the pump shows and hides it as before. Textured, glass, emissive,
//    instanced and hooked meshes stay as they are. Colours are exact: material.color is linear and so are vertex colours.
//    Kits that later animate, re-drape, recolour or re-show a packed source are caught by check(): the far group is put back
//    as it was (sources re-attached, merged mesh removed) the first time anything about a source changes.
//    ?farpack=0, or a module's build result / lod `farPack: false`, turns it off.
//
// 3. Far meshes that share a material are merged (frame-rate, mergeFar(); ?texpack=0 turns it off). Within one module, the
//    meshes left in its far groups after 2. (textured or not, and the packed meshes of 2.) that share a material and a
//    render state (shadows, render order, layers, culling, attribute layout) become one mesh at the module root: their
//    attributes copied as they are, with an index that lists each far group's triangles in turn. In every scene render,
//    right after the pumps (the driver's after()), the index is rewritten with the triangles of the far groups now shown,
//    only when that set has changed, and the merged mesh is hidden while none is. So the same triangles are drawn with the
//    same material and the same world matrix: only meshes whose own transform and every parent's up to the module root are
//    exactly the identity are merged. Left as they are: glossy materials (probes.js gives one the probe nearest its first
//    mesh), glass (glass.js night windows), trees (env/trees.js wind; night.js decides the lamp-light tree flag from the first
//    mesh it sees with a material: merged only when every mesh of the module with that material gets the merged mesh's
//    answer), transparent, blended or depth-special materials, and hooked, instanced, morphed or multi-material meshes.
//    What changes: the draw order of faces of one material at exactly the same depth, and a merged mesh is culled as one
//    (more triangles, fewer draws). check() puts the far groups back the first time a merged source, a parent of one or a
//    merged mesh changes, and before any change of 2. is put back. Needs the driver: off with ?pumps=0 and in the bake.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, LessEqualDepth, Matrix3, Matrix4, Mesh, NormalBlending, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { isPlainGlass } from '../hotspots/lib/glass.js';
import { isTree } from './night.js';

const own = (m, k) => Object.prototype.hasOwnProperty.call(m, k);
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap', 'bumpMap', 'displacementMap', 'envMap', 'lightMap'];

/** a material that can fold into a packed vertex-colour material without any visible change (strict: also default blend,
 *  depth and stencil state, and no userData a kit might use to find it again) */
export function plain(m, strict = false) {
  if (!m || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.vertexColors || m.transparent || m.opacity !== 1 || m.alphaTest) return false;
  for (const k of MAPS) if (m[k]) return false;
  if (m.emissive && m.emissive.getHex() !== 0) return false;
  if (own(m, 'onBeforeCompile') || own(m, 'customProgramCacheKey') || (m.defines && Object.keys(m.defines).some((d) => d !== 'STANDARD'))) return false; // every MeshStandardMaterial defines STANDARD
  if (/glass|lamp|light|lit/i.test(m.name || '') || m.userData?.noPack || m.userData?.campusProbe || m.wireframe || m.flatShading) return false;
  if (m.roughness <= 0.35) return false; // probes.js gives glossy materials a per-material env probe: keep those as they were
  if (strict) {
    if (m.blending !== NormalBlending || m.colorWrite === false || m.depthFunc !== LessEqualDepth || m.stencilWrite || m.clippingPlanes || m.alphaToCoverage || m.premultipliedAlpha || m.visible === false || m.forceSinglePass) return false;
    if (m.userData && Object.keys(m.userData).some((k) => k !== 'campusProbe')) return false;
  }
  return true;
}
/** what must match for two plain materials to share one packed material (colour, roughness and metalness move per vertex) */
export const finishKey = (m) => [m.side, m.envMapIntensity, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.depthWrite, m.depthTest, m.fog, m.toneMapped, m.shadowSide, m.dithering].join('|');

// The packed material takes roughness and metalness per vertex (attribute rm, flat per triangle, so the interpolated value is
// the material's value): MeshStandardMaterial's shader with only roughnessFactor/metalnessFactor read from the varying (packed
// materials have no maps). Its own roughness is 1 so probes.js (roughness <= 0.35) leaves it alone, as it left the sources.
// The hook is set once, when the material is made (before any scene assembly), with a fixed customProgramCacheKey: a later
// scene-level hook (night.js lampLit) wraps it (prev = m.onBeforeCompile; prev(s, r) first) and extends the key. One program
// per finish/scene variant, shared by every module (dp-kit and the loader use the same PACKS).
const RM_KEY = 'ae-dp-pack-rm';
export const PACKS = new Map();
export function packMat(src, i) {
  const m = src.clone(); m.color.setRGB(1, 1, 1); m.vertexColors = true; m.roughness = 1; m.metalness = 0; m.name = 'pack_plain_' + i; m.userData = { campusProbe: false };
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rm;\nvarying vec2 vRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = rm;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
  };
  m.customProgramCacheKey = () => RM_KEY;
  return m;
}
/** the shared packed material for a plain material's finish */
export function packFor(mat) {
  const k = finishKey(mat);
  if (!PACKS.has(k)) PACKS.set(k, packMat(mat, PACKS.size));
  return PACKS.get(k);
}

// ---------------------------------------------------------------- pumps
/** a near/far LOD pump: tiny, never culled, writes no colour, and does its work in onBeforeRender */
export function isPump(o) {
  if (!o.isMesh || !own(o, 'onBeforeRender') || o.onBeforeRender === Object3D.prototype.onBeforeRender || o.frustumCulled !== false || o.castShadow) return false;
  const m = o.material, g = o.geometry;
  if (!m || Array.isArray(m) || m.colorWrite !== false || !g || !g.attributes || !g.attributes.position || o.children.length) return false;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const r = g.boundingSphere ? g.boundingSphere.radius : Infinity;
  return Number.isFinite(r) && r < 0.05;
}
export function findPumps(root) { const out = []; root.traverse((o) => { if (isPump(o)) out.push(o); }); return out; }

/**
 * Drive pumps from scene.onBeforeRender instead of drawing them. add(pumps) takes them off every layer (their own mask is kept
 * for the camera test). Returns { add, count }.
 */
export function createPumpDriver(scene) {
  const list = []; // { p, mask, g }
  const hooks = []; // after(): run once the pumps have run
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, target) {
    if (prev) prev.call(this, renderer, sc, camera, target);
    const cm = camera.layers.mask;
    for (let i = 0; i < list.length; i++) {
      const q = list[i], p = q.p;
      if ((q.mask & cm) === 0 || p.material.visible === false || (q.g !== null && q.g.visible === false)) continue;
      let o = p, ok = true;
      while (o) { if (!o.visible) { ok = false; break; } if (!o.parent) break; o = o.parent; }
      if (!ok || o !== sc) continue;
      p.onBeforeRender(renderer, sc, camera, p.geometry, p.material, null);
    }
    for (let i = 0; i < hooks.length; i++) hooks[i](renderer, sc, camera);
  };
  return {
    // __pumpMask: the mask the pump would be drawn with, for render.js's view-pass scan (a pump on the view layer keeps that pass).
    // g (frame-rate, optional): a group the pumps are under, such as their module's; while it is hidden they are passed over at
    // once, where the walk above would stop at it (pumps stay where the kit put them: packFarGroups never moves one)
    add(pumps, g = null) { for (const p of pumps) { if (p.userData.__pumpDriven) continue; p.userData.__pumpDriven = true; p.userData.__pumpMask = p.layers.mask; list.push({ p, mask: p.layers.mask, g }); p.layers.mask = 0; } },
    // after(fn) (frame-rate): fn(renderer, scene, camera) runs in every render of the scene right after the pumps, before three
    // lists what to draw (far-pack.js 3. reads the visibility the pumps just set). Returns a function that removes it.
    after(fn) { hooks.push(fn); return () => { const i = hooks.indexOf(fn); if (i >= 0) hooks.splice(i, 1); }; },
    get count() { return list.length; },
  };
}

// ---------------------------------------------------------------- far groups
const EXCL = /tree|impostor|shade|veg|plant|shrub|bush|hedge|grass|flower|leaf|ivy|glass|lamp|light|glow|halo|water|window|sign/i;
const probeCam = new PerspectiveCamera(60, 1, 0.5, 20000);
const callPumps = (pumps, G, cam) => { for (const p of pumps) { try { p.onBeforeRender(G.renderer, G.scene, cam, p.geometry, p.material, null); } catch (e) { /* a pump that needs more than a camera: skipped */ } } };

function candidate(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || o.children.length || Array.isArray(o.material)) return false;
  if (own(o, 'onBeforeRender') || own(o, 'onAfterRender') || own(o, 'onBeforeShadow') || o.morphTargetInfluences || EXCL.test(o.name || '')) return false;
  if (!plain(o.material, true) || EXCL.test(o.material.name || '')) return false;
  const g = o.geometry, a = g && g.attributes;
  if (!a || !a.position || a.position.itemSize !== 3 || !a.normal || a.normal.itemSize !== 3) return false;
  if (g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return false;
  return true;
}
const sig = (o) => [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.scale.x, o.scale.y, o.scale.z, o.visible ? 1 : 0, ...o.matrix.elements];
const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && !(a[i] !== a[i] && b[i] !== b[i])) return false; return true; };
// what a kit could change about a source's look at run time (not version / onBeforeCompile: night.js lampLit patches shared
// materials after packing, and the packed material gets the same patch itself)
const matSig = (m) => [m.color.r, m.color.g, m.color.b, m.roughness, m.metalness, m.side, m.visible ? 1 : 0, m.transparent ? 1 : 0, m.opacity, m.vertexColors ? 1 : 0, m.map ? 1 : 0, m.normalMap ? 1 : 0, m.emissive.getHex(), m.flatShading ? 1 : 0, m.wireframe ? 1 : 0];
// frame-rate (flat, the default; ?frpump=0 off): the same numbers in a Float64Array per source, taken once at packing, and
// each check writes the live ones into one scratch array: no arrays made per source per check. Same values (a double is a
// double), same comparison (same(): NaN equals NaN)
const sigTo = (o, F) => {
  const p = o.position, q = o.quaternion, s = o.scale;
  F[0] = p.x; F[1] = p.y; F[2] = p.z; F[3] = q.x; F[4] = q.y; F[5] = q.z; F[6] = q.w; F[7] = s.x; F[8] = s.y; F[9] = s.z;
  F[10] = o.visible ? 1 : 0; F.set(o.matrix.elements, 11);
  return F;
};
const matTo = (m, F) => {
  F[0] = m.color.r; F[1] = m.color.g; F[2] = m.color.b; F[3] = m.roughness; F[4] = m.metalness; F[5] = m.side; F[6] = m.visible ? 1 : 0;
  F[7] = m.transparent ? 1 : 0; F[8] = m.opacity; F[9] = m.vertexColors ? 1 : 0; F[10] = m.map ? 1 : 0; F[11] = m.normalMap ? 1 : 0;
  F[12] = m.emissive.getHex(); F[13] = m.flatShading ? 1 : 0; F[14] = m.wireframe ? 1 : 0;
  return F;
};
const SIG_N = 27, MAT_N = 15, _sig = new Float64Array(SIG_N), _mat = new Float64Array(MAT_N);

const _rel = new Matrix4(), _inv = new Matrix4(), _nm = new Matrix3(), _v = new Vector3();
// one merged non-indexed geometry (position, normal, color, rm) in F's frame
function mergeInto(F, parts) {
  _inv.copy(F.matrixWorld).invert();
  let n = 0; for (const o of parts) { const g = o.geometry; n += g.index ? g.index.count : g.attributes.position.count; }
  n -= n % 3;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), RM = new Float32Array(n * 2);
  let v = 0, tris = 0;
  for (const o of parts) {
    const g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, ix = g.index, m = o.material;
    _rel.multiplyMatrices(_inv, o.matrixWorld); _nm.getNormalMatrix(_rel);
    const flip = _rel.determinant() < 0, cnt = ix ? ix.count : pa.count, col = m.color, r = m.roughness, mt = m.metalness;
    for (let t = 0; t + 2 < cnt; t += 3) {
      for (let k = 0; k < 3; k++) {
        const kk = flip && k ? 3 - k : k, i = ix ? ix.getX(t + kk) : t + kk;
        _v.fromBufferAttribute(pa, i).applyMatrix4(_rel); P[v * 3] = _v.x; P[v * 3 + 1] = _v.y; P[v * 3 + 2] = _v.z;
        _v.fromBufferAttribute(na, i).applyMatrix3(_nm).normalize(); N[v * 3] = _v.x; N[v * 3 + 1] = _v.y; N[v * 3 + 2] = _v.z;
        C[v * 3] = col.r; C[v * 3 + 1] = col.g; C[v * 3 + 2] = col.b; RM[v * 2] = r; RM[v * 2 + 1] = mt;
        v++;
      }
      tris++;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P.subarray(0, v * 3), 3)); g.setAttribute('normal', new BufferAttribute(N.subarray(0, v * 3), 3));
  g.setAttribute('color', new BufferAttribute(C.subarray(0, v * 3), 3)); g.setAttribute('rm', new BufferAttribute(RM.subarray(0, v * 2), 2));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return { g, tris };
}

// ---------------------------------------------------------------- same-material far meshes (3., frame-rate)
const TEX_NAME = 'far:texpack', TEX_O = { name: TEX_NAME };
// probes.js wantsProbe, inlined (probes.js pulls in the sky): a glossy material gets the env probe nearest its first mesh
const glossy = (m) => !!(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && !(m.userData && m.userData.campusProbe === false) && m.roughness <= 0.35;
// a material another system decides about per mesh, or finds again by a flag: trees (wind, lamp-light tree flag), night
// glass (glass.js: also by mesh and parent names), probes, opt-outs
const special = (m) => {
  const u = m.userData || {};
  return !!(u.noPack || u.uTime !== undefined || u.kgNight || u.parallaxGlass || u.clearGlass || u.ngGlass) || glossy(m) || isPlainGlass(m, null);
};
/** a material whose meshes give the same pixels drawn in one call, in any order: opaque, no blending, default depth state */
function texMat(m) {
  if (!m?.isMaterial || m.isShaderMaterial || m.visible === false || m.transparent || m.opacity !== 1 || m.blending !== NormalBlending || m.alphaToCoverage) return false;
  if (m.depthTest !== true || m.depthWrite !== true || m.depthFunc !== LessEqualDepth || m.colorWrite === false || m.stencilWrite || m.wireframe || m.transmission > 0) return false;
  return !own(m, 'onBeforeRender') && !EXCL.test(m.name || '') && !special(m);
}
// what check() watches on a merged material: anything that would make the order of its draws (or a per-mesh choice) matter
const texMatTo = (m, F) => {
  F[0] = m.transparent ? 1 : 0; F[1] = m.opacity; F[2] = m.blending; F[3] = m.depthTest ? 1 : 0; F[4] = m.depthWrite ? 1 : 0; F[5] = m.depthFunc;
  F[6] = m.colorWrite ? 1 : 0; F[7] = m.stencilWrite ? 1 : 0; F[8] = m.alphaToCoverage ? 1 : 0; F[9] = m.wireframe ? 1 : 0; F[10] = m.transmission > 0 ? 1 : 0;
  F[11] = special(m) ? 1 : 0;
  return F;
};
const TM_N = 12, _tm = new Float64Array(TM_N);
const ID16 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** its own transform is exactly the identity, and the renderer's update keeps its world matrix its parent's */
const identity = (o) => {
  const p = o.position, q = o.quaternion, s = o.scale, e = o.matrix.elements;
  if (p.x !== 0 || p.y !== 0 || p.z !== 0 || q.x !== 0 || q.y !== 0 || q.z !== 0 || q.w !== 1 || s.x !== 1 || s.y !== 1 || s.z !== 1 || o.matrixWorldAutoUpdate !== true) return false;
  for (let i = 0; i < 16; i++) if (e[i] !== ID16[i]) return false;
  return true;
};
/** a node between a merged source and the module root: one three only passes through (no LOD, no hook, no group order) */
const throughNode = (n) => (n.type === 'Group' || n.type === 'Object3D' || n.type === 'Mesh') && !own(n, 'onBeforeRender') && !(n.isGroup && n.renderOrder !== 0) && identity(n);
function texCandidate(o) {
  if (!o.isMesh || o.type !== 'Mesh' || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || o.children.length || Array.isArray(o.material) || !o.visible) return false;
  if (own(o, 'onBeforeRender') || own(o, 'onAfterRender') || own(o, 'onBeforeShadow') || own(o, 'onAfterShadow') || o.morphTargetInfluences || o.customDepthMaterial || o.customDistanceMaterial) return false;
  return !EXCL.test(o.name || '') && identity(o) && texMat(o.material);
}
/** the attribute layout of a geometry that can be copied into a merged one as it is, else '' (its groups do not matter:
 *  three draws the whole draw range of a mesh with one material, in the colour and the shadow passes) */
function attrKey(g) {
  if (!g?.isBufferGeometry || g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return '';
  if (g.morphAttributes && Object.keys(g.morphAttributes).length) return '';
  const a = g.attributes, pos = a.position;
  if (pos?.itemSize !== 3) return '';
  const n = pos.count, ks = [];
  for (const k of Object.keys(a).sort()) {
    const t = a[k];
    if (!t?.isBufferAttribute || t.isInstancedBufferAttribute || t.count !== n || !ArrayBuffer.isView(t.array)) return '';
    ks.push(`${k}:${t.itemSize}:${t.normalized ? 1 : 0}:${t.array.constructor.name}:${t.gpuType}`);
  }
  const ix = g.index;
  if (ix && (!ix.isBufferAttribute || ix.itemSize !== 1 || !ArrayBuffer.isView(ix.array))) return '';
  // every position finite (a NaN would make three log the merged bounding sphere) and every index in range
  const P = pos.array;
  for (let i = 0; i < P.length; i++) if (!Number.isFinite(P[i])) return '';
  if (ix) { const I = ix.array; for (let i = 0; i < ix.count; i++) if (!(I[i] < n)) return ''; }
  return ks.join(',');
}
// a parent's transform and group order (its visibility is the gate's to read)
const pathTo = (o, F) => {
  const p = o.position, q = o.quaternion, s = o.scale;
  F[0] = p.x; F[1] = p.y; F[2] = p.z; F[3] = q.x; F[4] = q.y; F[5] = q.z; F[6] = q.w; F[7] = s.x; F[8] = s.y; F[9] = s.z;
  F[10] = o.renderOrder; F.set(o.matrix.elements, 11);
  return F;
};
const rsOf = (o) => [o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask, o.frustumCulled];
const rsSame = (o, r) => o.castShadow === r[0] && o.receiveShadow === r[1] && o.renderOrder === r[2] && o.layers.mask === r[3] && o.frustumCulled === r[4];

/**
 * 3. above for one module. root: its group; farSet: its far groups; toggled: what the probe showed or hid (left alone);
 * after: the pump driver's after(). Returns null when nothing was merged, else { unions, meshesIn, meshesOut, bytes, writes
 * (index rewrites since), live, changed(), undo(), gate() }.
 */
export function mergeFar(root, farSet, toggled, after) {
  const byKey = new Map();
  const visit = (o) => {
    for (const c of o.children) {
      if (farSet.has(c) || toggled.has(c) || !c.visible || isPump(c) || EXCL.test(c.name || '')) continue;
      if (texCandidate(c)) {
        const ak = attrKey(c.geometry);
        if (!ak) continue;
        const k = `${c.material.id}|${c.castShadow}|${c.receiveShadow}|${c.renderOrder}|${c.layers.mask}|${c.frustumCulled}|${ak}`;
        let L = byKey.get(k);
        if (!L) {
          L = [];
          byKey.set(k, L);
        }
        L.push(c);
      } else if (throughNode(c)) visit(c);
    }
  };
  for (const F of farSet) if (!F.isMesh && !EXCL.test(F.name || '')) visit(F);
  // the nodes from a parent up to the module root (exclusive), or null when one of them is not a plain identity node
  const paths = new Map();
  const pathOf = (par) => {
    if (paths.has(par)) return paths.get(par);
    const nodes = [];
    let n = par;
    while (n && n !== root && throughNode(n)) { nodes.push(n); n = n.parent; }
    const r = n === root ? nodes : null;
    paths.set(par, r);
    return r;
  };
  // night.js lampLitTree gives a material the tree flag of the first mesh it meets with it: merge a material only when every
  // mesh of the module that has it gets the same flag as the merged mesh, so whichever comes first, the flag is the same
  const mats = new Set();
  for (const L of byKey.values()) if (L.length > 1) mats.add(L[0].material);
  if (!mats.size) return null;
  const bad = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (mats.has(m) && !bad.has(m) && isTree(o, m) !== isTree(TEX_O, m)) bad.add(m);
  });
  const parts = new Map(), U = [], S = [];
  let meshesIn = 0, bytes = 0;
  for (const L of byKey.values()) {
    if (L.length < 2 || bad.has(L[0].material)) continue;
    // the sources by parent (a part: shown or hidden together), each part's vertices and triangles contiguous
    const byPart = new Map();
    let cnt = 0;
    for (const o of L) {
      if (!pathOf(o.parent)) continue;
      let q = byPart.get(o.parent);
      if (!q) {
        q = [];
        byPart.set(o.parent, q);
      }
      q.push(o); cnt++;
    }
    if (cnt < 2) continue;
    const list = [...byPart.values()].flat(), g0 = list[0].geometry, names = Object.keys(g0.attributes).sort();
    let nv = 0, ni = 0;
    for (const o of list) { const g = o.geometry, c = g.index ? g.index.count : g.attributes.position.count; nv += g.attributes.position.count; ni += c - (c % 3); }
    if (!ni) continue;
    const arrs = names.map((k) => new g0.attributes[k].array.constructor(nv * g0.attributes[k].itemSize));
    const master = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); // (65535 is the primitive restart index)
    const entries = [];
    let v = 0, w = 0;
    for (const [par, q] of byPart) {
      let part = parts.get(par);
      if (!part) {
        part = { nodes: pathOf(par), on: undefined, ch: false };
        parts.set(par, part);
      }
      const s0 = w;
      for (const o of q) {
        const g = o.geometry, a = g.attributes, n = a.position.count, ix = g.index, c = ix ? ix.count : n, c3 = c - (c % 3);
        for (let i = 0; i < names.length; i++) arrs[i].set(a[names[i]].array, v * a[names[i]].itemSize);
        if (ix) { const I = ix.array; for (let j = 0; j < c3; j++) master[w + j] = I[j] + v; }
        else for (let j = 0; j < c3; j++) master[w + j] = v + j;
        w += c3; v += n;
      }
      if (w > s0) entries.push({ part, s: s0, e: w });
    }
    const geo = new BufferGeometry();
    names.forEach((k, i) => { const t = g0.attributes[k], b = new BufferAttribute(arrs[i], t.itemSize, t.normalized); b.gpuType = t.gpuType; geo.setAttribute(k, b); });
    const live = master.slice(), index = new BufferAttribute(live, 1);
    index.setUsage(DynamicDrawUsage);
    geo.setIndex(index);
    geo.computeBoundingSphere();
    if (!geo.boundingSphere || !Number.isFinite(geo.boundingSphere.radius)) { geo.dispose(); continue; }
    const o0 = list[0], mat = o0.material, mesh = new Mesh(geo, mat);
    mesh.name = TEX_NAME; mesh.castShadow = o0.castShadow; mesh.receiveShadow = o0.receiveShadow; mesh.renderOrder = o0.renderOrder;
    mesh.layers.mask = o0.layers.mask; mesh.frustumCulled = o0.frustumCulled; mesh.userData.farPack = mesh.userData.texPack = true;
    for (const o of list) {
      const g = o.geometry;
      S.push({ o, parent: o.parent, geo: g, mat, names, at: names.map((k) => g.attributes[k]), av: names.map((k) => g.attributes[k].version), ix: g.index, iv: g.index ? g.index.version : -1, s: sigTo(o, new Float64Array(SIG_N)), rs: rsOf(o) });
      o.parent.remove(o);
    }
    root.add(mesh);
    mesh.updateMatrixWorld(true);
    U.push({ mesh, geo, mat, master, live, entries, tm: texMatTo(mat, new Float64Array(TM_N)), rs: rsOf(mesh) });
    meshesIn += list.length;
    bytes += master.byteLength * 2;
    for (const a of arrs) bytes += a.byteLength;
  }
  if (!U.length) return null;
  const P = [...parts.values()];
  let live = true, writes = 0;
  // the gate: a part is drawn when every node from its parent up to the module root is visible (the module root and above
  // are the merged mesh's own); the index is rewritten for the merged meshes with a part whose state changed
  const gate = (force) => {
    if (!live || (!force && (!root.visible || !root.parent))) return;
    let ch = false;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], ns = p.nodes;
      let on = true;
      for (let j = 0; j < ns.length; j++) if (!ns[j].visible) { on = false; break; }
      if (on !== p.on) { p.on = on; p.ch = true; ch = true; }
    }
    if (!ch) return;
    for (let i = 0; i < U.length; i++) {
      const u = U[i], es = u.entries;
      let d = false;
      for (let j = 0; j < es.length; j++) if (es[j].part.ch) { d = true; break; }
      if (!d) continue;
      let n = 0;
      for (let j = 0; j < es.length; j++) { const e = es[j]; if (e.part.on) { u.live.set(u.master.subarray(e.s, e.e), n); n += e.e - e.s; } }
      u.geo.setDrawRange(0, n);
      u.mesh.visible = n > 0;
      // (an update range of 0 would upload the rest of the array: nothing is drawn then, so nothing is uploaded)
      if (n > 0) { const ix = u.geo.index; ix.clearUpdateRanges(); ix.addUpdateRange(0, n); ix.needsUpdate = true; }
      writes++;
    }
    for (let i = 0; i < P.length; i++) P[i].ch = false;
  };
  // check(): the parents (where they are, transform, group order), the sources (detached, same geometry, attributes,
  // material, transform, visibility, render state), the merged meshes and their materials (see texMatTo)
  const nodes = [], seen = new Set();
  for (const p of P) for (const n of p.nodes) if (!seen.has(n)) { seen.add(n); nodes.push({ c: n, parent: n.parent, s: pathTo(n, new Float64Array(SIG_N)) }); }
  const changed = () => {
    for (const q of nodes) if (q.c.parent !== q.parent || !same(q.s, pathTo(q.c, _sig))) return true;
    for (const s of S) {
      const o = s.o, g = o.geometry;
      if (o.parent || g !== s.geo || o.material !== s.mat || g.index !== s.ix || (s.ix && s.ix.version !== s.iv)) return true;
      let na = 0;
      for (const _k in g.attributes) na++;
      if (na !== s.names.length) return true;
      for (let i = 0; i < s.at.length; i++) if (g.attributes[s.names[i]] !== s.at[i] || s.at[i].version !== s.av[i]) return true;
      if (!same(s.s, sigTo(o, _sig)) || !rsSame(o, s.rs)) return true;
    }
    for (const u of U) if (u.mesh.parent !== root || u.mesh.material !== u.mat || u.mesh.geometry !== u.geo || !rsSame(u.mesh, u.rs) || !same(u.tm, texMatTo(u.mat, _tm))) return true;
    return false;
  };
  let off = null;
  const undo = () => {
    if (!live) return;
    live = false;
    if (off) off();
    for (const u of U) { root.remove(u.mesh); u.geo.dispose(); }
    for (const s of S) if (!s.o.parent && s.parent) s.parent.add(s.o);
  };
  off = after(() => gate(false));
  gate(true);
  writes = 0;
  return { unions: U.length, meshesIn, meshesOut: U.length, bytes, get writes() { return writes; }, get live() { return live; }, changed, undo, gate };
}

/**
 * Pack the far groups of one installed module. l: the hotspot record (group, centre, radius, base, hide). pumps: its pumps.
 * after (frame-rate): the pump driver's after(), to merge same-material far meshes too (3. above; null: not).
 * Returns { packs: [{ F, merged, sources }], meshesIn, meshesOut, tex (3.: mergeFar's result or null), check(), revert() }
 * or null when nothing was packed or merged.
 */
export function packFarGroups(l, pumps, G, { hide = 650, flat = true, after: hook = null } = {}) {
  const sigOf = flat ? (o) => sigTo(o, new Float64Array(SIG_N)) : sig, matOf = flat ? (m) => matTo(m, new Float64Array(MAT_N)) : matSig;
  const sigNow = flat ? (o) => sigTo(o, _sig) : sig, matNow = flat ? (m) => matTo(m, _mat) : matSig;
  if (!pumps.length || !G.renderer) return null;
  const root = l.group, objs = [];
  root.traverse((o) => objs.push(o));
  const before = objs.map((o) => o.visible);
  // the farthest place the module is still drawn from (hotspots.js hides it at hide m past its radius)
  const d = (l.radius || 50) + Math.max(50, (l.hide || hide) - 5);
  probeCam.position.set(l.centre.x + d, (l.base || 0) + 1.7, l.centre.z); probeCam.lookAt(l.centre.x, (l.base || 0) + 1.7, l.centre.z); probeCam.updateMatrixWorld(true);
  callPumps(pumps, G, probeCam); callPumps(pumps, G, probeCam); // twice: nested pumps see their parents' flips
  const after = objs.map((o) => o.visible), toggled = new Set(), farSet = new Set();
  objs.forEach((o, i) => { if (before[i] !== after[i]) toggled.add(o); if (!before[i] && after[i]) farSet.add(o); });
  // put visibility back, then let the pumps see the real camera (exactly what the first frame would do)
  objs.forEach((o, i) => { o.visible = before[i]; });
  if (G.camera) { G.camera.updateMatrixWorld(); callPumps(pumps, G, G.camera); }
  if (!farSet.size) return null;
  root.updateMatrixWorld(true);
  const packs = []; let meshesIn = 0, meshesOut = 0;
  for (const F of farSet) {
    if (F.isMesh || EXCL.test(F.name || '')) continue; // (a far group inside another one is packed on its own: walk stops at it)
    const byKey = new Map();
    const walk = (o, chain) => {
      for (const c of o.children) {
        if (farSet.has(c) || toggled.has(c) || !c.visible || isPump(c) || EXCL.test(c.name || '')) continue;
        if (candidate(c)) { const m = c.material, k = finishKey(m) + '|' + c.castShadow + '|' + c.receiveShadow + '|' + c.renderOrder + '|' + c.layers.mask + '|' + c.frustumCulled; if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push({ o: c, chain }); }
        else if ((c.type === 'Group' || c.type === 'Object3D' || c.isMesh) && !own(c, 'onBeforeRender') && !c.isInstancedMesh && !c.isSkinnedMesh) walk(c, chain.concat([c]));
      }
    };
    walk(F, []);
    const merged = [], sources = [], chainNodes = new Set();
    for (const list of byKey.values()) {
      if (list.length < 2) continue;
      const parts = list.map((q) => q.o), m0 = parts[0].material;
      const { g } = mergeInto(F, parts);
      const mesh = new Mesh(g, packFor(m0));
      mesh.name = (F.name || 'far') + ':pack'; mesh.castShadow = parts[0].castShadow; mesh.receiveShadow = parts[0].receiveShadow; mesh.renderOrder = parts[0].renderOrder;
      mesh.layers.mask = parts[0].layers.mask; mesh.frustumCulled = parts[0].frustumCulled; mesh.userData.farPack = true;
      for (const q of list) {
        const o = q.o, a = o.geometry.attributes;
        sources.push({ o, parent: o.parent, geo: o.geometry, mat: o.material, pv: a.position.version, nv: a.normal.version, iv: o.geometry.index ? o.geometry.index.version : -1, s: sigOf(o), ms: matOf(o.material) });
        for (const c of q.chain) chainNodes.add(c);
        o.parent.remove(o);
      }
      F.add(mesh); mesh.updateMatrixWorld(true);
      merged.push(mesh); meshesIn += list.length; meshesOut++;
    }
    if (merged.length) packs.push({ F, merged, sources, chain: [...chainNodes].map((c) => ({ c, s: sigOf(c) })), live: true });
  }
  const tex = hook ? mergeFar(root, farSet, toggled, hook) : null;
  if (!packs.length && !tex) return null;
  const changed = (pk) => {
    for (const q of pk.chain) if (!same(q.s, sigNow(q.c))) return true;
    for (const s of pk.sources) {
      const o = s.o, g = o.geometry, a = g.attributes;
      if (o.parent || g !== s.geo || o.material !== s.mat || !a.position || !a.normal) return true;
      if (a.position.version !== s.pv || a.normal.version !== s.nv || (g.index ? g.index.version : -1) !== s.iv) return true;
      if (!same(s.s, sigNow(o)) || !same(s.ms, matNow(o.material))) return true;
    }
    return false;
  };
  const undo = (pk) => {
    pk.live = false;
    for (const m of pk.merged) { pk.F.remove(m); m.geometry.dispose(); }
    for (const s of pk.sources) if (!s.o.parent && s.parent) s.parent.add(s.o);
  };
  return {
    packs, meshesIn, meshesOut, tex,
    /** true (and the far groups put back as they were) when a packed or merged source changed since packing. The merged
     *  meshes of 3. go first, all at once: they may hold the packed meshes of 2. */
    check() {
      const dirty = [];
      for (const pk of packs) if (pk.live && changed(pk)) dirty.push(pk);
      let any = false;
      if (tex?.live && (dirty.length || tex.changed())) { tex.undo(); any = true; }
      for (const pk of dirty) { undo(pk); any = true; }
      return any;
    },
    revert() { if (tex) tex.undo(); for (const pk of packs) if (pk.live) undo(pk); },
  };
}
