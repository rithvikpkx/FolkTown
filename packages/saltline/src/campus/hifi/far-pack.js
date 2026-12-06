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
import { BufferAttribute, BufferGeometry, LessEqualDepth, Matrix3, Matrix4, Mesh, NormalBlending, Object3D, PerspectiveCamera, Vector3 } from 'three';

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
  };
  return {
    // __pumpMask: the mask the pump would be drawn with, for render.js's view-pass scan (a pump on the view layer keeps that pass).
    // g (frame-rate, optional): a group the pumps are under, such as their module's; while it is hidden they are passed over at
    // once, where the walk above would stop at it (pumps stay where the kit put them: packFarGroups never moves one)
    add(pumps, g = null) { for (const p of pumps) { if (p.userData.__pumpDriven) continue; p.userData.__pumpDriven = true; p.userData.__pumpMask = p.layers.mask; list.push({ p, mask: p.layers.mask, g }); p.layers.mask = 0; } },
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

/**
 * Pack the far groups of one installed module. l: the hotspot record (group, centre, radius, base, hide). pumps: its pumps.
 * Returns { packs: [{ F, merged, sources }], meshesIn, meshesOut, check(), revert() } or null when nothing was packed.
 */
export function packFarGroups(l, pumps, G, { hide = 650, flat = true } = {}) {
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
  if (!packs.length) return null;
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
    packs, meshesIn, meshesOut,
    /** true (and the far group put back as it was) when a packed source changed since packing */
    check() { let any = false; for (const pk of packs) if (pk.live && changed(pk)) { undo(pk); any = true; } return any; },
    revert() { for (const pk of packs) if (pk.live) undo(pk); },
  };
}
