/**
 * Avatars for remote players.
 *
 * A GLB that meets docs/avatar-contract.md is used when a URL is configured (`?avatar=` or
 * `VITE_AVATAR_URL`); otherwise, or if the file fails to load or breaks the contract, every
 * player gets the built-in figure (the bot rig, `createPuppetFactory` in net/puppets.js). No
 * avatar files exist yet, so the built-in figure is the normal path, and the GLB code (loader,
 * SkeletonUtils, meshopt) loads only when a URL is set.
 *
 * Both kinds of puppet have the same interface:
 * - `root` (add it to the scene), `headPos` (world, the nameplate anchor);
 * - `setPose(s, k, full)`: `s = { x, y, z (feet), yaw (0 faces -z), pitch, crouch, ads, weapon,
 *   alive }`; `full` also animates, with `k` the seconds since the last full pose;
 * - `resetMotion()`: forget the velocity estimate (after a teleport or a respawn);
 * - `kick(n)`, `hit(fromYaw, lethal)`, `muzzle(out) → out`, `setTint(color | null)`,
 *   `setFar?(far)`, `dispose()`.
 *
 * Both follow the room's move tuning (`setMoveTuning`): it sets how fast the GLB clips play and
 * where the built-in figure's head sits.
 */
import { DEFAULT_MOVE_TUNING } from '@folktown/sim/saltline';
import {
  AnimationMixer,
  BoxGeometry,
  Group,
  LoopOnce,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { createPuppetFactory, sprintFrom } from './puppets.js';

/** The clips the contract requires. */
export const AVATAR_CLIPS = [
  'idle',
  'walk',
  'sprint',
  'crouch_idle',
  'crouch_walk',
  'jump',
  'land',
  'ads',
  'attack',
  'reload',
  'hit_reaction',
  'knocked_down',
];
/** The bones the contract requires (Mixamo names, prefix stripped). */
export const AVATAR_BONES = [
  'Hips',
  'Spine',
  'Neck',
  'Head',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
];
/** Past this distance a GLB avatar shows its `_far` mesh. */
export const AVATAR_FAR_M = 50;
const MAX_BONES = 64;
/** Below this speed (m/s) a GLB avatar stands still: idle clips, no footsteps. */
const MOVING_SPEED = 0.5;

// GLTFLoader sanitises node names (`mixamorig:Hips` loads as `mixamorigHips`), so the colon is
// optional; `userData.name` keeps the name as written in the file.
const boneName = (name) => name.replace(/^mixamorig\d*:?/, '');
const nodeName = (o) => o.userData?.name ?? o.name;

// Every mesh under a node named `*_far`. A node with several primitives loads as a Group whose
// meshes are named after the glTF mesh, not the node, so the name test is on the ancestors.
function farMeshes(scene) {
  const far = new Set();
  scene.traverse((o) => {
    if (nodeName(o).endsWith('_far')) o.traverse((m) => m.isMesh && far.add(m));
  });
  return far;
}

// Frees what a loaded avatar holds on the GPU: its geometries, materials and their textures, and
// its skeletons' bone textures. Clones share the geometries and materials, so only for a template.
function freeScene(scene) {
  const skeletons = new Set();
  const materials = new Set();
  scene.traverse((o) => {
    if (o.isSkinnedMesh) skeletons.add(o.skeleton);
    if (!o.isMesh) return;
    o.geometry?.dispose();
    for (const m of [o.material].flat()) if (m) materials.add(m);
  });
  for (const s of skeletons) s.dispose();
  for (const m of materials) {
    for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
    m.dispose();
  }
}

/**
 * The contract rules the game relies on at run time (the full check is tools/net/avatar-check.mjs).
 *
 * @param {{ scene: import('three').Object3D, animations: { name: string }[] }} gltf
 * @returns {string[]} The broken rules; empty when the file is usable.
 */
export function checkAvatar(gltf) {
  const problems = [];
  const skinned = [];
  const sockets = { hand_r: 0, head: 0 };
  let tint = false;
  gltf.scene.traverse((o) => {
    if (o.isSkinnedMesh) skinned.push(o);
    if (Object.hasOwn(sockets, o.name)) sockets[o.name] += 1;
    if (o.isMesh) {
      for (const m of [o.material].flat()) if (m?.name === 'tint') tint = true;
    }
  });
  const far = farMeshes(gltf.scene);
  const near = skinned.filter((m) => !far.has(m));
  if (near.length === 0) problems.push('no skinned mesh');
  const bones = new Set();
  for (const m of skinned) for (const b of m.skeleton.bones) bones.add(b);
  if (bones.size > MAX_BONES) problems.push(`${bones.size} bones (at most ${MAX_BONES})`);
  const names = new Set([...bones].map((b) => boneName(b.name)));
  const missingBones = AVATAR_BONES.filter((n) => !names.has(n));
  if (missingBones.length) problems.push(`missing bones: ${missingBones.join(', ')}`);
  for (const [name, n] of Object.entries(sockets)) {
    if (n !== 1) problems.push(`socket ${name} found ${n} times (needs 1)`);
  }
  if (!tint) problems.push('no material called tint');
  const clips = new Set(gltf.animations.map((a) => a.name));
  const missingClips = AVATAR_CLIPS.filter((n) => !clips.has(n));
  if (missingClips.length) problems.push(`missing clips: ${missingClips.join(', ')}`);
  return problems;
}

/**
 * Loads and checks an avatar GLB. Rejects with the broken rules if it can't be used.
 *
 * @param {string} url
 */
export async function loadAvatar(url) {
  const [{ GLTFLoader }, { MeshoptDecoder }, { clone }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
    import('three/examples/jsm/utils/SkeletonUtils.js'),
  ]);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const problems = checkAvatar(gltf);
  if (problems.length) throw new Error(`${url}: ${problems.join('; ')}`);
  const clips = Object.fromEntries(gltf.animations.map((a) => [a.name, a]));
  return { scene: gltf.scene, clips, clone };
}

/**
 * The body clip a GLB avatar plays at `speed` (m/s) under the room's move tuning: crouched walk
 * or idle; sprint past halfway between the walk and sprint speeds; walk; then aim or idle. The
 * moving clips play at `rate` = speed over the tuning's speed for them, kept within 0.5–1.6.
 *
 * @param {number} speed
 * @param {boolean} crouch
 * @param {boolean} ads
 * @param {{ walkSpeed: number, sprintSpeed: number, crouchSpeed: number }} move
 * @param {{ name: string, rate: number, moving: boolean }} out  Filled in and returned.
 */
export function bodyClip(speed, crouch, ads, move, out) {
  const moving = speed > MOVING_SPEED;
  let name = 'idle';
  let rate = 1;
  if (crouch) {
    name = moving ? 'crouch_walk' : 'crouch_idle';
    if (moving) rate = speed / move.crouchSpeed;
  } else if (speed > sprintFrom(move)) {
    name = 'sprint';
    rate = speed / move.sprintSpeed;
  } else if (moving) {
    name = 'walk';
    rate = speed / move.walkSpeed;
  } else if (ads) name = 'ads';
  out.name = name;
  out.rate = Math.min(1.6, Math.max(0.5, rate));
  out.moving = moving;
  return out;
}

/**
 * @param {object} G  The game (`window.__G`): `mats`, `scene`, …
 * @param {{ url?: string | null, onStep?: (p: object, speed: number, crash: boolean) => void,
 *   load?: typeof loadAvatar }} [options]  `load` stands in for `loadAvatar` (tests).
 */
export function createAvatars(G, { url = null, onStep = null, load = loadAvatar } = {}) {
  const builtin = createPuppetFactory(G, { onStep });
  const room = { move: DEFAULT_MOVE_TUNING };
  const live = new Set();
  let template = null;
  let generation = 0;
  let disposed = false;
  const ready = url
    ? load(url).then(
        (t) => {
          // A load that finishes after dispose is freed, not used.
          if (disposed) {
            freeScene(t.scene);
            return;
          }
          template = t;
          generation += 1;
        },
        (err) => console.warn('[avatars] using the built-in figure:', err?.message ?? err),
      )
    : Promise.resolve();
  return {
    /** Settles when the GLB has loaded or failed (at once without a URL). */
    ready,
    /** Bumps when the GLB arrives: puppets made before it can be remade. */
    get generation() {
      return generation;
    },
    get usingFile() {
      return template !== null;
    },
    get count() {
      return live.size;
    },
    /**
     * The room's move tuning (`tuning.move`, from the welcome). Null for the defaults.
     *
     * @param {object | null} move
     */
    setMoveTuning(move) {
      room.move = move ?? DEFAULT_MOVE_TUNING;
      builtin.setMoveTuning(room.move);
    },
    /** @param {{ tint?: number | null }} [options] */
    create({ tint = null } = {}) {
      const p = template
        ? glbPuppet(G, template, { tint, onStep, room })
        : builtin.create({ tint });
      const dispose = p.dispose;
      p.dispose = () => {
        live.delete(p);
        dispose();
      };
      live.add(p);
      return p;
    },
    dispose() {
      disposed = true;
      for (const p of [...live]) p.dispose();
      builtin.dispose();
      if (template) freeScene(template.scene);
      template = null;
    },
  };
}

// A GLB avatar: one clip for the legs and body picked from speed and crouch, cross-faded; recoil
// and the flinch are procedural on the spine; `knocked_down` plays once when out of play. The
// clone shares the template's geometries and materials; its skeletons and tint materials are its
// own.
function glbPuppet(G, t, { tint, onStep, room }) {
  const root = new Group();
  root.name = 'avatar';
  root.rotation.order = 'YXZ';
  const model = t.clone(t.scene);
  root.add(model);
  const tintMat = new Map();
  const skeletons = new Set();
  const near = [];
  const far = [];
  let spine = null;
  const farSet = farMeshes(model);
  model.traverse((o) => {
    if (o.isBone && boneName(o.name) === 'Spine1') spine = o;
    if (o.isBone && !spine && boneName(o.name) === 'Spine') spine = o;
    if (o.isSkinnedMesh) skeletons.add(o.skeleton);
    if (!o.isMesh) return;
    o.castShadow = true;
    (farSet.has(o) ? far : near).push(o);
    const swap = (m) => {
      if (m?.name !== 'tint') return m;
      if (!tintMat.has(m)) tintMat.set(m, m.clone());
      return tintMat.get(m);
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  for (const m of far) m.visible = false;
  const head = model.getObjectByName('head');
  const hand = model.getObjectByName('hand_r');
  const primary = makePrimary(G);
  hand.add(primary.group);
  const mixer = new AnimationMixer(model);
  const act = {};
  for (const name of AVATAR_CLIPS) act[name] = mixer.clipAction(t.clips[name]);
  for (const name of ['jump', 'land', 'attack', 'reload', 'hit_reaction', 'knocked_down']) {
    act[name].setLoop(LoopOnce, 1);
    act[name].clampWhenFinished = name === 'knocked_down';
  }
  let base = act.idle;
  base.play();
  const last = new Vector3();
  const clip = { name: 'idle', rate: 1, moving: false };
  let has = false;
  let speed = 0;
  let alive = true;
  let recoil = 0;
  let flinch = 0;
  let phase = 0;

  const fade = (next, s = 0.2) => {
    if (next === base) return;
    next.reset().setEffectiveWeight(1).fadeIn(s).play();
    base.fadeOut(s);
    base = next;
  };

  const P = {
    root,
    headPos: new Vector3(),
    setPose(s, k = 0, full = true) {
      root.position.set(s.x, s.y, s.z);
      root.rotation.set(0, s.yaw + Math.PI, 0);
      const al = s.alive !== false;
      if (al !== alive) {
        alive = al;
        if (!al) fade(act.knocked_down, 0.15);
        else {
          has = false;
          fade(act.idle, 0.1);
        }
      }
      if (full && k > 0) {
        if (has) {
          const v = Math.hypot(s.x - last.x, s.z - last.z) / k;
          speed = v > 20 ? 0 : speed + (v - speed) * (1 - Math.exp(-12 * k));
        }
        last.set(s.x, s.y, s.z);
        has = true;
        if (alive) {
          bodyClip(speed, (+s.crouch || 0) > 0.5, (+s.ads || 0) > 0.5, room.move, clip);
          const want = act[clip.name];
          fade(want);
          want.timeScale = clip.rate;
          if (clip.moving && onStep) {
            const d = want.getClip().duration || 1;
            const ph = Math.floor((want.time / d) * 2);
            if (ph !== phase) onStep(P, speed, false);
            phase = ph;
          }
        }
        recoil *= Math.exp(-9 * k);
        flinch *= Math.exp(-6 * k);
        mixer.update(k);
        if (spine) spine.rotation.x -= recoil * 0.08 + flinch * 0.1;
      }
      model.updateMatrixWorld(true);
      head.getWorldPosition(P.headPos);
    },
    resetMotion() {
      has = false;
    },
    kick(n = 1) {
      recoil = Math.min(1.5, recoil + 0.6 * n);
    },
    hit(_fromYaw, lethal = false) {
      flinch = Math.min(1.2, flinch + 0.5);
      if (!lethal && alive) act.hit_reaction.reset().setEffectiveWeight(0.6).play();
    },
    muzzle(out) {
      root.updateMatrixWorld(true);
      return out.set(0, 0, 0.62).applyMatrix4(primary.group.matrixWorld);
    },
    setTint(color) {
      for (const [src, m] of tintMat) {
        if (color == null) m.color.copy(src.color);
        else m.color.setHex(color);
      }
    },
    setFar(isFar) {
      if (!far.length) return;
      for (const m of near) m.visible = !isFar;
      for (const m of far) m.visible = isFar;
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      root.removeFromParent();
      for (const m of tintMat.values()) m.dispose();
      for (const s of skeletons) s.dispose();
      primary.dispose();
    },
  };
  P.setTint(tint);
  return P;
}

// A small stand-in primary for GLB avatars: barrel along the socket's +Z, top along +Y.
function makePrimary(G) {
  const shared = G.mats?.get?.('gunmetal', { triplanar: true });
  const mat =
    shared ?? new MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.6 });
  const parts = [
    [0.05, 0.09, 0.42, 0, 0, 0.12],
    [0.025, 0.025, 0.3, 0, 0.015, 0.47],
    [0.045, 0.1, 0.18, 0, -0.02, -0.17],
    [0.035, 0.12, 0.05, 0, -0.08, 0.04],
  ];
  const group = new Group();
  const geos = [];
  for (const [w, h, d, x, y, z] of parts) {
    const g = new BoxGeometry(w, h, d);
    geos.push(g);
    const m = new Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
  }
  return {
    group,
    dispose() {
      group.removeFromParent();
      for (const g of geos) g.dispose();
      if (!shared) mat.dispose();
    },
  };
}
