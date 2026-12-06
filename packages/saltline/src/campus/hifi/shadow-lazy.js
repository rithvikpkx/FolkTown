// frame-rate (C1, ?frshlazy=1, off by default): the sun's shadow map is kept, on a frame that would draw it again, when
// nothing it draws can have changed since it was last drawn (it would come out the same).
//
// render.js draws the map every other frame at quality high (every frame on ultra): about 160 shadow draws at the
// spawn, 0.9-2.1 ms of main thread each time at a 4x CPU throttle (tools/perf/frame-breakdown.mjs). The map's box
// follows the player (hifi/index.js sunFollow), not the view, so while the player stands, aims or turns most of those
// draws give the same map again. installLazyShadow() hooks the scene's onBeforeRender: in the main camera's render, after
// three's scene update and before its shadow pass, when the renderer is about to draw the map (shadowMap.needsUpdate),
// it asks skip(), and clears needsUpdate when that says the map would come out the same. skip() says draw when, since
// the last draw:
//  - maxAge frames went by (?frshage=<frames>, 30 by default: half a second at 60 fps). This bounds what the checks below
//    do not see: a module's own LOD swap or far-pack index rewrite and a facade chunk's near/far swap (they follow the
//    camera's distance, so they come as the player moves, and the sun moves with the player in 4 cm steps; a smaller
//    move or the camera alone can swap one), a facade chunk or an interior part built while shown, the texture of an
//    alpha-tested caster under the level root arriving late;
//  - the map was drawn in a render skip() was not asked in (another camera's, a new map, shadowMap.autoUpdate);
//  - the sun or its target moved (the player moved 4 cm or more, or the time of day changed), the shadow camera's
//    projection, up or map size changed, or the main camera's layers did;
//  - epoch() changed: hifi/hotspots.js bumps it when it shows or hides a module (the view culling: turning does this), an
//    interior or an interior floor, and when it reverts a far pack;
//  - the level root gained or lost a child;
//  - a light outside the level root other than the sun casts shadows (needsUpdate is the renderer's, for every light;
//    under the root none does: the hifi, interior and belltower lights are castShadow false);
//  - a module that moves on its own (movers(): freeze.js NEVER, the airport's beacon and wind sock) is shown and its
//    bounding sphere is in the light's box;
//  - the casters outside the level root (bots, other players, props, dropped weapons, effects) in the light's box are not
//    the same as at the last draw: the same objects in the same order, each with the same world matrix, geometry, draw
//    range, groups, index and position buffers (id and version), instance count and matrix version, and the material
//    state the depth pass reads (WebGLShadowMap.getDepthMaterial: id, version, visible, side, shadowSide, alphaTest,
//    wireframe, alphaToCoverage, displacement; with an alpha test the map and alphaMap, their version and uv transform).
//    A skinned, morphed or batched caster, or one with a customDepthMaterial, an onBeforeShadow or clipped shadows, in
//    the box always draws.
// Casters are picked as WebGLShadowMap.renderObject picks them (the PCF types; a VSM map is never kept): visible with
// all their parents, on a layer of the main camera, castShadow, and the frustumCulled ones only when
// Frustum.intersectsObject puts them in the box. Matrices are this render's (the hook runs after the scene update). A
// kept map keeps its shadow.matrix too: three updates both only when it draws the map, so they always match.
// verify (?frshcheck=1, for tools): every frame skip() is asked, the same record is also taken of every caster in the
// box, the level root's too, and on a kept frame compared with the one of the last draw: stats.stale counts the kept
// frames that would have drawn something else, stats.staleWhy the first few, with the caster and what differed;
// stats.staleHard the kept frames with a caster that always draws (or a casting light) under the root, hardWhy which.
import { Frustum, Matrix4, Object3D, OrthographicCamera, Vector3, VSMShadowMap } from 'three';

/** Frames a map is kept at most (?frshage=<frames>). */
export const MAX_AGE = 30;

/** Light state slots: sun and target positions (6), shadow projection (16), shadow camera up (3), map size (2), layers (1). */
const LIGHT = 28;

const NO_HOOK = Object3D.prototype.onBeforeShadow;

const same = (a, b) => a === b || (Number.isNaN(a) && Number.isNaN(b));
/** The first n values of a and b agree (NaN agrees with NaN). */
const sameValues = (a, b, n) => {
  for (let i = 0; i < n; i++) if (!same(a[i], b[i])) return false;
  return true;
};

/**
 * A record of casters: values (v, the first len of them are this record's), how many casters (n), the first one that
 * always draws (hard), whether a light other than the sun casts (light), and with objs each caster and its offset.
 */
const record = (withObjs) => ({
  v: [],
  len: 0,
  n: 0,
  hard: null,
  light: false,
  objs: withObjs ? [] : null,
  offs: withObjs ? [] : null,
});
const clear = (r) => {
  r.len = 0;
  r.n = 0;
  r.hard = null;
  r.light = false;
  if (r.objs) {
    r.objs.length = 0;
    r.offs.length = 0;
  }
};
const put = (r, x) => {
  r.v[r.len++] = x;
};

/** Buffers without an id of their own (an InterleavedBuffer) get one here. */
const ids = new WeakMap();
let nextId = 1;
const idOf = (x) => {
  if (x.id !== undefined) return x.id;
  let i = ids.get(x);
  if (i === undefined) {
    nextId++;
    i = -nextId;
    ids.set(x, i);
  }
  return i;
};
const putBuffer = (r, a) => {
  if (!a) {
    put(r, -1);
    put(r, -1);
    return;
  }
  const b = a.isInterleavedBufferAttribute ? a.data : a;
  put(r, idOf(b));
  put(r, b.version);
};
const putTexture = (r, t) => {
  if (!t) {
    put(r, -1);
    return;
  }
  put(r, t.id);
  put(r, t.version);
  if (t.matrixAutoUpdate) {
    put(r, t.offset.x);
    put(r, t.offset.y);
    put(r, t.repeat.x);
    put(r, t.repeat.y);
    put(r, t.rotation);
    put(r, t.center.x);
    put(r, t.center.y);
  } else for (const x of t.matrix.elements) put(r, x);
};

/** A material's state as the depth pass reads it (WebGLShadowMap.getDepthMaterial); false: clipped shadows (always draw). */
const pushMaterial = (r, m) => {
  if (!m) {
    put(r, -1);
    return true;
  }
  put(r, m.id);
  put(r, m.version);
  put(r, m.visible ? 1 : 0);
  put(r, m.side);
  put(r, m.shadowSide ?? -1);
  put(r, m.alphaTest);
  put(r, (m.wireframe ? 1 : 0) + (m.alphaToCoverage ? 2 : 0));
  const alpha = m.alphaTest > 0 || m.alphaToCoverage;
  putTexture(r, alpha ? m.map : null);
  putTexture(r, alpha ? m.alphaMap : null);
  putTexture(r, m.displacementMap);
  put(r, m.displacementMap ? m.displacementScale : 0);
  const clip = !!(m.clipShadows && m.clippingPlanes?.length);
  put(r, clip ? 1 : 0);
  return !clip;
};

/** Values before a caster's geometry: id (1) and world matrix (16); its geometry's fixed part is GEOMETRY more. */
const MATRIX_END = 17;
const GEOMETRY = 8;

/**
 * One caster's record: id, world matrix, geometry (id, draw range, index, position, groups), instances, material(s).
 * false: it always draws (skinned, morphed, batched, a customDepthMaterial, an onBeforeShadow, clipped shadows).
 */
const pushCaster = (r, o) => {
  put(r, o.id);
  const e = o.matrixWorld.elements;
  for (let i = 0; i < 16; i++) put(r, e[i]);
  const g = o.geometry;
  if (g) {
    put(r, g.id);
    put(r, g.drawRange.start);
    put(r, g.drawRange.count);
    putBuffer(r, g.index);
    putBuffer(r, g.attributes.position);
    put(r, g.groups.length);
    if (Array.isArray(o.material)) {
      for (const x of g.groups) {
        put(r, x.start);
        put(r, x.count);
        put(r, x.materialIndex ?? 0);
      }
    }
  } else put(r, -1);
  if (o.isInstancedMesh) {
    put(r, o.count);
    put(r, o.instanceMatrix.version);
  }
  let ok = !(
    o.isSkinnedMesh ||
    o.isBatchedMesh ||
    o.morphTargetInfluences?.length ||
    o.customDepthMaterial ||
    o.onBeforeShadow !== NO_HOOK
  );
  const m = o.material;
  if (Array.isArray(m)) {
    put(r, m.length);
    for (const x of m) ok = pushMaterial(r, x) && ok;
  } else ok = pushMaterial(r, m) && ok;
  return ok;
};

/**
 * @param {object} o
 * @param {import('three').Object3D} o.scene
 * @param {import('three').Object3D} o.root the level root: its casters are covered by epoch(), movers() and maxAge
 * @param {import('three').DirectionalLight} o.sun
 * @param {import('three').Camera} o.camera the main camera (its layers pick the casters, as in WebGLShadowMap)
 * @param {() => number} [o.epoch] changes when something under the root that casts may have changed
 * @param {() => Iterable<{ group: import('three').Object3D, sphere: import('three').Sphere }>} [o.movers] groups under
 *   the root that move on their own, with a bounding sphere in world space
 * @param {number} [o.maxAge]
 * @param {boolean} [o.verify] also record every caster in the box and count kept frames that differ (stats.stale)
 */
export function lazyShadow({
  scene,
  root,
  sun,
  camera,
  epoch = () => 0,
  movers = () => [],
  maxAge = MAX_AGE,
  verify = false,
}) {
  const view = new OrthographicCamera();
  const pm = new Matrix4();
  const box = new Frustum();
  const tgt = new Vector3();
  /** Draws by first reason, and frames kept; with verify, kept frames that differed. */
  const stats = {
    calls: 0,
    kept: 0,
    gone: 0,
    age: 0,
    other: 0,
    sun: 0,
    epoch: 0,
    children: 0,
    lights: 0,
    movers: 0,
    casters: 0,
    inBox: 0,
  };
  if (verify) Object.assign(stats, { stale: 0, staleWhy: [], staleHard: 0, hardWhy: [], all: 0 });
  const light = new Float64Array(LIGHT);
  const last = { k: -Infinity, epoch: 0, nRoot: -1, light: new Float64Array(LIGHT) };
  let other = true;
  // the casters outside the root now and at the last draw; with verify, every caster's (all, allWas)
  let cur = record(false);
  let was = record(false);
  let all = verify ? record(true) : null;
  let allWas = verify ? record(true) : null;

  const readLight = () => {
    const a = sun.matrixWorld.elements;
    const b = sun.target.matrixWorld.elements;
    const p = sun.shadow.camera.projectionMatrix.elements;
    const u = sun.shadow.camera.up;
    light[0] = a[12];
    light[1] = a[13];
    light[2] = a[14];
    light[3] = b[12];
    light[4] = b[13];
    light[5] = b[14];
    for (let i = 0; i < 16; i++) light[6 + i] = p[i];
    light[22] = u.x;
    light[23] = u.y;
    light[24] = u.z;
    light[25] = sun.shadow.mapSize.x;
    light[26] = sun.shadow.mapSize.y;
    light[27] = camera.layers.mask;
  };
  // the light's box as LightShadow.updateMatrices sets it, on a camera of our own (sun.shadow is left as it was drawn)
  const setBox = () => {
    view.up.copy(sun.shadow.camera.up);
    view.position.setFromMatrixPosition(sun.matrixWorld);
    tgt.setFromMatrixPosition(sun.target.matrixWorld);
    view.lookAt(tgt);
    view.updateMatrixWorld();
    pm.multiplyMatrices(sun.shadow.camera.projectionMatrix, view.matrixWorldInverse);
    box.setFromProjectionMatrix(pm);
  };
  const visit = (o, r) => {
    if (o.visible === false) return;
    if (o.layers.test(camera.layers)) {
      if (
        (o.isMesh || o.isLine || o.isPoints) &&
        o.castShadow &&
        (!o.frustumCulled || box.intersectsObject(o))
      ) {
        r.n++;
        if (r.objs) {
          r.objs.push(o);
          r.offs.push(r.len);
        }
        if (!pushCaster(r, o) && !r.hard) r.hard = o;
      } else if (o.isLight && o.castShadow && o !== sun) r.light = true;
    }
    const ch = o.children;
    for (let i = 0; i < ch.length; i++) visit(ch[i], r);
  };
  const moverIn = () => {
    for (const m of movers()) if (m.group.visible && box.intersectsSphere(m.sphere)) return true;
    return false;
  };
  // verify: what differs between the record now and at the last draw (the first caster that does)
  const nameOf = (o) => {
    let t = o;
    while (t.parent && t.parent !== root && t.parent !== scene) t = t.parent;
    return `${o.name || o.type}${t !== o ? ` in ${t.name || t.type}` : ''}`;
  };
  const whyStale = (k) => {
    const n = Math.max(all.objs.length, allWas.objs.length);
    for (let i = 0; i < n; i++) {
      const a = all.objs[i];
      const b = allWas.objs[i];
      if (a !== b) return { k, why: 'set', now: a ? nameOf(a) : '-', was: b ? nameOf(b) : '-' };
      const s0 = all.offs[i];
      const s1 = i + 1 < all.offs.length ? all.offs[i + 1] : all.len;
      const t0 = allWas.offs[i];
      const t1 = i + 1 < allWas.offs.length ? allWas.offs[i + 1] : allWas.len;
      if (s1 - s0 !== t1 - t0) return { k, why: 'record', now: nameOf(a) };
      for (let j = 0; j < s1 - s0; j++) {
        if (!same(all.v[s0 + j], allWas.v[t0 + j])) {
          const why =
            j < MATRIX_END
              ? 'matrix'
              : j < MATRIX_END + GEOMETRY
                ? 'geometry'
                : 'groups, instances or material';
          return { k, why, now: nameOf(a) };
        }
      }
    }
    return { k, why: '?' };
  };

  return {
    stats,
    /** The map was (or will be) drawn without skip() being asked: the next call draws. */
    invalidate() {
      other = true;
    },
    /** true: keep the map this frame (k: frames so far). */
    skip(k) {
      stats.calls++;
      readLight();
      setBox();
      clear(cur);
      const ch = scene.children;
      for (let i = 0; i < ch.length; i++) if (ch[i] !== root) visit(ch[i], cur);
      stats.inBox = cur.n;
      let why = '';
      if (!root.parent) why = 'gone';
      else if (k < last.k || k - last.k >= maxAge) why = 'age';
      else if (other) why = 'other';
      else if (!sameValues(light, last.light, LIGHT)) why = 'sun';
      else if (epoch() !== last.epoch) why = 'epoch';
      else if (root.children.length !== last.nRoot) why = 'children';
      else if (cur.light) why = 'lights';
      else if (moverIn()) why = 'movers';
      else if (cur.hard || cur.len !== was.len || !sameValues(cur.v, was.v, cur.len))
        why = 'casters';
      if (verify) {
        clear(all);
        for (let i = 0; i < ch.length; i++) visit(ch[i], all);
        stats.all = all.n;
        if (!why && (all.len !== allWas.len || !sameValues(all.v, allWas.v, all.len))) {
          stats.stale++;
          if (stats.staleWhy.length < 8) stats.staleWhy.push(whyStale(k));
        } else if (!why && (all.hard || all.light)) {
          // under the root: a caster that always draws, or a casting light; kept, but not proved the same
          stats.staleHard++;
          if (stats.hardWhy.length < 8)
            stats.hardWhy.push({ k, now: all.hard ? nameOf(all.hard) : 'a light' });
        }
        if (why) [all, allWas] = [allWas, all];
      }
      if (!why) {
        stats.kept++;
        return true;
      }
      stats[why]++;
      other = false;
      last.k = k;
      last.epoch = epoch();
      last.nRoot = root.children.length;
      last.light.set(light);
      [cur, was] = [was, cur];
      return false;
    },
  };
}

/**
 * lazyShadow() on the scene's onBeforeRender (after the hooks already there): in each render with the main camera in
 * which the renderer is about to draw the sun's shadow map, a kept map clears shadowMap.needsUpdate. A render in which
 * the map is drawn without asking (another camera's, a new map, autoUpdate) makes the next one draw. Installing it again
 * on a scene takes the earlier one off. Returns { stats, skip, invalidate, dispose }.
 * @param {Parameters<typeof lazyShadow>[0]} o
 */
export function installLazyShadow(o) {
  const { scene, camera, sun } = o;
  if (scene.__lazyShadow) scene.__lazyShadow.dispose();
  const lazy = lazyShadow(o);
  const prev = scene.onBeforeRender;
  let frame = 0;
  let off = false;
  const hook = function (renderer, sc, cam, target) {
    if (prev) prev.call(this, renderer, sc, cam, target);
    if (off) return;
    const main = cam === camera;
    if (main) frame++;
    const sm = renderer.shadowMap;
    if (!sm?.enabled || !sun.castShadow || sun.visible === false || !sun.layers.test(cam.layers)) {
      return; // the sun's map is not drawn in this render
    }
    if (!sm.autoUpdate && !sm.needsUpdate) return;
    if (!main || sm.autoUpdate || sm.type === VSMShadowMap || !sun.shadow.map) {
      lazy.invalidate(); // drawn without asking skip(): the next main render draws
      return;
    }
    if (lazy.skip(frame)) sm.needsUpdate = false;
  };
  scene.onBeforeRender = hook;
  const out = {
    stats: lazy.stats,
    skip: lazy.skip,
    invalidate: lazy.invalidate,
    dispose() {
      off = true;
      if (scene.onBeforeRender === hook) scene.onBeforeRender = prev;
      if (scene.__lazyShadow === out) scene.__lazyShadow = null;
    },
  };
  scene.__lazyShadow = out;
  return out;
}
