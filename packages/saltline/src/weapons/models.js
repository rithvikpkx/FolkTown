// Swaps Saltline's procedural gun meshes for the GLBs described in weapons.json. Any failure leaves the procedural gun untouched.
//
// "native" models (public/models/weapons/*) are authored directly in the rig's gun space (metres, -z forward, y up) and carry
// Empty locators (loc_sight, loc_mag, loc_bolt, loc_grip, loc_fore, loc_muzzle, loc_eject, loc_slide). Their moving parts are
// re-parented onto the rig's animated groups at the exact rest pivots, so magazines drop straight out of the magwell, bolts and
// slides cycle, and the sight line stays dead centre for ADS.
import { Box3, Vector3, Matrix4, TextureLoader, SRGBColorSpace } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import manifest from './weapons.json';
import { addIronSights } from './sights.js';

const base = import.meta.env?.BASE_URL ?? '/';
const texCache = new Map();

function loadTex(f, srgb) {
  const key = f + (srgb ? '#s' : '');
  if (!texCache.has(key))
    texCache.set(
      key,
      new TextureLoader().loadAsync(base + f).then((t) => {
        t.flipY = false; // glTF convention
        t.anisotropy = 8;
        if (srgb) t.colorSpace = SRGBColorSpace;
        return t;
      }),
    );
  return texCache.get(key);
}

async function applyMaps(model, maps, keepFactors) {
  const jobs = [];
  const done = new Set();
  model.traverse((c) => {
    const m = c.material;
    const t = m && maps && maps[m.name];
    if (!t || done.has(m)) return;
    done.add(m);
    jobs.push(
      Promise.all([loadTex(t.map, true), loadTex(t.normal, false), loadTex(t.orm, false)]).then(([a, n, r]) => {
        m.map = a;
        m.normalMap = n;
        m.roughnessMap = m.metalnessMap = m.aoMap = r;
        // native models keep their authored per-part metal/roughness factors (the ORM map modulates them)
        if (!keepFactors) m.roughness = m.metalness = 1;
        m.needsUpdate = true;
      }),
    );
  });
  await Promise.all(jobs);
}

/**
 * Pure fit math (exported for tests). For native models: scale (default 1) and an offset that puts loc_sight on the rig's
 * sight line (x = 0, y = rigSight[1]); optional alignZ slides the sight to a given z. sight is loc_sight in model space.
 */
export function computeFit(d, sight, rigSight) {
  const s = d.scale ?? 1;
  const position = [0, 0, 0];
  if (sight) {
    position[0] = -sight[0] * s;
    if (rigSight) position[1] = rigSight[1] - sight[1] * s;
    if (d.alignZ != null) position[2] = d.alignZ - sight[2] * s;
  }
  return { scale: s, position };
}

/** Root-space positions of every loc_* Empty (model must be parentless with an up-to-date matrixWorld). */
export function locatorsOf(model) {
  const out = {};
  model.traverse((o) => {
    if (/^loc_/.test(o.name)) out[o.name] = o.getWorldPosition(new Vector3());
  });
  return out;
}

// move obj (inside the parentless model) under group, keeping its root-space pose relative to the group's rest pose
function reparent(obj, group) {
  group.updateMatrix();
  const local = new Matrix4().copy(group.matrix).invert().multiply(obj.matrixWorld);
  obj.removeFromParent();
  local.decompose(obj.position, obj.quaternion, obj.scale);
  group.add(obj);
}

/** rig: {root, flash, magGroup?, boltGroup?, slideGroup?, setMagRest?, applyWeaponMeta?}; layer: the view-model render layer. */
export async function attachModel(rig, id, layer) {
  const d = manifest[id];
  if (!d) return false;
  try {
    const model = (await new GLTFLoader().loadAsync(base + d.url)).scene;
    await applyMaps(model, d.maps, !!d.native);
    model.rotation.y = ((d.rotationY ?? 0) * Math.PI) / 180;
    model.updateMatrixWorld(true);
    const sightNode = model.getObjectByName('loc_sight');
    if (d.native) {
      const sp = sightNode ? sightNode.getWorldPosition(new Vector3()).toArray() : null;
      const fit = computeFit(d, sp, rig.sight);
      model.scale.setScalar(fit.scale);
      model.position.fromArray(fit.position);
    } else {
      // legacy fit: rotate, scale the longest horizontal extent to length, then front and top into the rig's gun space
      let box = new Box3().setFromObject(model);
      model.scale.setScalar(d.length / Math.max(box.max.x - box.min.x, box.max.z - box.min.z));
      model.updateMatrixWorld(true);
      box = new Box3().setFromObject(model);
      const c = box.getCenter(new Vector3());
      model.position.set(d.x - c.x, d.topY - box.max.y, d.frontZ - box.min.z);
      const align = d.alignNode && model.getObjectByName(d.alignNode);
      if (align) {
        model.updateMatrixWorld(true);
        model.position.z += d.alignZ - new Box3().setFromObject(align).getCenter(new Vector3()).z;
      }
      if (sightNode) {
        model.updateMatrixWorld(true);
        model.position.x -= sightNode.getWorldPosition(new Vector3()).x;
      }
    }
    model.updateMatrixWorld(true);
    const L = locatorsOf(model);
    model.traverse((o) => {
      o.frustumCulled = false;
      o.layers.set(layer);
    });
    // procedural meshes go only now that the model is ready; the animated groups stay and receive the GLB parts
    const keep = new Set([rig.flash, rig.magGroup, rig.boltGroup, rig.slideGroup].filter(Boolean));
    for (const ch of [...rig.root.children]) if (!keep.has(ch)) rig.root.remove(ch);
    if (rig.magGroup) {
      rig.magGroup.clear();
      const mag = d.magazine && model.getObjectByName(d.magazine);
      if (mag) {
        // the magazine's pivot is the GLB magwell locator, so the reload drops it straight down its own axis
        if (L.loc_mag && rig.setMagRest) rig.setMagRest(L.loc_mag.clone());
        reparent(mag, rig.magGroup);
      }
    }
    for (const [group, names] of [
      [rig.boltGroup, d.bolt],
      [rig.slideGroup, d.slide],
    ]) {
      const list = [].concat(names || []).map((n) => model.getObjectByName(n)).filter(Boolean);
      if (!group || !list.length) continue;
      group.clear();
      for (const o of list) reparent(o, group);
    }
    rig.root.add(model);
    // personalize-game: iron-sight overlay for manifest entries with `sights` (the legacy lab M4A1; native guns carry their own sight)
    if (d.sights) addIronSights(rig, model, d.sights, layer);
    rig.root.updateMatrixWorld(true);
    if (rig.applyWeaponMeta)
      rig.applyWeaponMeta({
        sight: L.loc_sight,
        muzzle: L.loc_muzzle,
        eject: L.loc_eject,
        gripPos: L.loc_grip,
        forePos: L.loc_fore,
        supportPos: L.loc_fore,
        boltPos: L.loc_bolt,
        slidePos: L.loc_slide,
      });
    if (d.name) {
      rig.name = d.name;
      if (rig.slot) rig.slot.name = d.name;
    }
    return true;
  } catch (e) {
    console.warn(`[weapons] ${id} model failed, keeping procedural gun: ${e}`);
    return false;
  }
}
