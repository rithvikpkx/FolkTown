#!/usr/bin/env node
/**
 * Checks player-avatar GLBs against the avatar contract (docs/avatar-contract.md).
 *
 * Usage: node tools/net/avatar-check.mjs [--json] <file.glb> [...]
 *
 * Prints one pass/fail table per file, or JSON with --json. Exits 0 when every file passes, 1 when
 * any check fails and 2 for bad arguments.
 *
 * Geometry is measured as glTF defines skinning: a vertex lands at
 * sum(weight * jointWorld * inverseBind * position). Clips are sampled at their first frame (the
 * in-place check also samples the last).
 */
import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

/** The contract's numbers (metres, bytes, degrees). */
export const LIMITS = Object.freeze({
  maxBytes: 2_000_000,
  maxTextureSide: 1024,
  height: 1.8,
  /** 5 % of 1.80 m: heights from 1.71 m to 1.89 m pass. */
  heightTolerance: 0.09,
  maxFeetY: 0.03,
  maxCentreOffset: 0.15,
  maxBones: 64,
  maxMaterials: 2,
  maxTriangles: 10_000,
  maxFarTriangles: 2_500,
  maxFarHeightDiff: 0.05,
  /** Head-sphere centres from packages/sim/src/saltline/hitbox.ts (STAND_EYE, CROUCH_EYE). */
  standHead: 1.68,
  crouchHead: 1.05,
  headTolerance: 0.06,
  maxInPlaceDrift: 0.1,
  maxAimDegrees: 20,
  minAimUp: 0.7,
  minAxisDot: 0.9,
});

/** The team-tint material's exact name. */
export const TINT_MATERIAL = 'tint';
/** Mesh nodes whose names end with this form the far version. */
export const FAR_SUFFIX = '_far';
/** Socket node name -> the bone it must sit under. */
export const SOCKETS = Object.freeze({ hand_r: 'RightHand', head: 'Head' });
/** Texture formats the contract allows (as named by `sniffImage`). The game has no KTX2 decoder. */
export const TEXTURE_FORMATS = Object.freeze(['WebP']);

export const REQUIRED_CLIPS = Object.freeze([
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
]);

/** Clips whose hips must not travel. */
export const IN_PLACE_CLIPS = Object.freeze(['walk', 'sprint', 'crouch_walk']);

/** Mixamo bone names every avatar needs (matched after stripping `mixamorig:`). */
export const REQUIRED_BONES = Object.freeze([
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
]);

/** Strips Mixamo's prefix: `mixamorig:`, `mixamorig1:`, or `mixamorig` after three.js renaming. */
export const MIXAMO_PREFIX = /^mixamorig\d*:?/;

const DRACO = 'KHR_draco_mesh_compression';
const BASISU = 'KHR_texture_basisu';
const NO_KTX2 = 'The game has no KTX2 decoder. Export the atlas as WebP instead.';
/** Required extensions the game's GLTFLoader can satisfy (it sets the meshopt decoder). */
const LOADABLE_REQUIRED = new Set([
  'EXT_texture_webp',
  'EXT_meshopt_compression',
  'KHR_mesh_quantization',
  'KHR_texture_transform',
]);
const READ_EXTENSIONS = ALL_EXTENSIONS.filter((ext) => ext.EXTENSION_NAME !== DRACO);
const TRS_PATHS = new Set(['translation', 'rotation', 'scale']);
const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** Report rows, in print order: [id, label]. */
const ROWS = [
  ['file', 'File: GLB, at most 2 MB'],
  ['extensions', 'Extensions the game can load'],
  ['texture', 'One texture atlas, <= 1024, WebP'],
  ['skeleton', 'One skeleton, at most 64 bones'],
  ['bones', 'Mixamo bone names'],
  ['height', 'Height 1.80 m (1.71 to 1.89)'],
  ['origin', 'Feet at y = 0, centred on the origin'],
  ['axes', '+Y up, facing +Z'],
  ['sockets', 'Sockets hand_r and head'],
  ['aim', 'hand_r points ahead in ads'],
  ['materials', 'At most 2 materials, one named tint'],
  ['triangles', 'At most 10,000 triangles'],
  ['far', 'Far version: _far, at most 2,500 triangles'],
  ['clips', 'All 12 clips'],
  ['in-place', 'walk, sprint, crouch_walk in place'],
  ['head-stand', 'Head centre 1.68 m in idle'],
  ['head-crouch', 'Head centre 1.05 m in crouch_idle'],
];

/**
 * @typedef {{ id: string, label: string, status: 'pass' | 'fail' | 'skip', detail: string,
 *   hint?: string }} Check
 * @typedef {{ ok: boolean, checks: Check[], info: Record<string, unknown> }} AvatarResult
 */

let ioPromise = null;

/** One shared reader with every extension but Draco, and the meshopt decoder. */
function getIO() {
  ioPromise ??= MeshoptDecoder.ready.then(() =>
    new NodeIO()
      .setLogger(new Logger(Logger.Verbosity.SILENT))
      .registerExtensions(READ_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder }),
  );
  return ioPromise;
}

/**
 * Checks one avatar GLB against the contract. Never throws for a bad file: problems become
 * failed rows.
 * @param {Uint8Array | ArrayBuffer} input the file's bytes
 * @returns {Promise<AvatarResult>}
 */
export async function checkAvatar(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const report = createReport();
  const info = { bytes: bytes.byteLength };
  try {
    await runChecks(bytes, report, info);
  } catch (error) {
    info.error = messageOf(error);
    report.skipRest(`stopped: ${info.error}`);
  }
  report.skipRest('not checked');
  const ok = !info.error && report.checks.every((check) => check.status === 'pass');
  return { ok, checks: report.checks, info };
}

function createReport() {
  const checks = ROWS.map(([id, label]) => ({ id, label, status: 'skip', detail: '' }));
  const byId = new Map(checks.map((check) => [check.id, check]));
  const done = new Set();
  const set = (id, status, detail, hint) => {
    const check = byId.get(id);
    check.status = status;
    check.detail = detail;
    if (hint) check.hint = hint;
    else delete check.hint;
    done.add(id);
  };
  return {
    checks,
    get: (id) => byId.get(id),
    pass: (id, detail) => set(id, 'pass', detail),
    fail: (id, detail, hint) => set(id, 'fail', detail, hint),
    skip: (id, detail) => set(id, 'skip', detail),
    skipRest(detail) {
      for (const check of checks) if (!done.has(check.id)) set(check.id, 'skip', detail);
    },
  };
}

async function runChecks(bytes, report, info) {
  if (!isGlb(bytes)) {
    report.fail(
      'file',
      bytes.byteLength === 0 ? 'the file is empty' : 'not a GLB (no binary glTF header)',
      'Export as glTF Binary (.glb), with everything embedded.',
    );
    report.skipRest('the file is not a GLB');
    return;
  }
  const size = `${(bytes.byteLength / 1e6).toFixed(2)} MB`;
  const sizeOk = bytes.byteLength <= LIMITS.maxBytes;
  const io = await getIO();
  let jsonDoc;
  try {
    jsonDoc = await io.binaryToJSON(bytes);
  } catch (error) {
    report.fail(
      'file',
      `${size}; cannot parse it: ${messageOf(error)}`,
      'Export as glTF Binary (.glb), with everything embedded.',
    );
    report.skipRest('the file could not be parsed');
    return;
  }
  if (sizeOk) report.pass('file', size);
  else {
    report.fail(
      'file',
      `${size}, over 2.00 MB`,
      'See "If the file is too big" in docs/avatar-contract.md.',
    );
  }

  const extensionsOk = checkExtensions(jsonDoc.json, report, info);

  let doc;
  try {
    doc = await io.readJSON(jsonDoc);
  } catch (error) {
    if (extensionsOk) {
      report.fail(
        'file',
        `${size}; cannot read it: ${messageOf(error)}`,
        'Export again from Blender as glTF Binary (.glb).',
      );
    }
    report.skipRest(`the file could not be read: ${messageOf(error)}`);
    return;
  }
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  if (!scene) {
    report.fail('file', `${size}; the file has no scene`, 'Export again from Blender.');
    report.skipRest('the file has no scene');
    return;
  }

  checkTexture(root, report, info);

  /** @type {import('@gltf-transform/core').Node[]} */
  const nodes = [];
  scene.traverse((node) => nodes.push(node));
  const meshNodes = nodes.filter((node) => node.getMesh());
  const farNodes = meshNodes.filter((node) => node.getName().endsWith(FAR_SUFFIX));
  const mainNodes = meshNodes.filter((node) => !node.getName().endsWith(FAR_SUFFIX));
  const rest = createPose(null);

  const skins = root.listSkins();
  const mainSkin = mainNodes.find((node) => node.getSkin())?.getSkin() ?? skins[0] ?? null;
  const joints = mainSkin ? mainSkin.listJoints() : [];
  info.bones = joints.length;
  checkSkeleton(skins, joints, report);
  const bones = checkBones(joints, report, info);

  const main = measure(mainNodes, rest);
  const far = measure(farNodes, rest);
  checkHeight(main, report, info);
  checkAxes(bones, rest, report);

  const clips = new Map();
  for (const anim of root.listAnimations()) {
    const list = clips.get(anim.getName()) ?? [];
    list.push(anim);
    clips.set(anim.getName(), list);
  }
  info.clips = [...clips.keys()];
  const clip = (name) => clips.get(name)?.[0] ?? null;

  const sockets = checkSockets(nodes, root, report);
  checkAim(sockets.get('hand_r'), clip('ads'), report);
  checkMaterials(main, far, report, info);
  checkTriangles(main, report, info);
  checkFar(farNodes, main, far, joints, report, info);
  checkClips(clips, report);
  checkInPlace(bones.get('Hips'), clip, report);
  checkHead(mainNodes, mainSkin, bones.get('Head'), clip, rest, report, info);
}

function checkExtensions(json, report, info) {
  const used = json.extensionsUsed ?? [];
  const required = json.extensionsRequired ?? [];
  info.extensionsUsed = used;
  info.extensionsRequired = required;
  const problems = [];
  let hint;
  if (used.includes(DRACO)) {
    problems.push('uses Draco compression');
    hint = 'Turn off Compression in the Blender exporter: the game has no Draco decoder.';
  }
  const unknown = required.filter((name) => name !== DRACO && !LOADABLE_REQUIRED.has(name));
  if (unknown.length > 0) {
    problems.push(`requires ${unknown.join(', ')}`);
    hint ??= unknown.includes(BASISU)
      ? NO_KTX2
      : 'The game cannot load these. Turn off the export options that add them.';
  }
  if (problems.length > 0) {
    report.fail('extensions', problems.join('; '), hint);
    return false;
  }
  report.pass('extensions', used.length > 0 ? used.join(', ') : 'none');
  return true;
}

function checkTexture(root, report, info) {
  const textures = root.listTextures().map((texture) => sniffImage(texture.getImage()));
  info.textures = textures;
  const names = textures.map(describeImage);
  if (textures.length === 0) {
    report.fail(
      'texture',
      'no texture',
      'Give both materials the same base-colour texture: one atlas, at most 1024 x 1024.',
    );
    return;
  }
  if (textures.length > 1) {
    const formats = new Set(textures.map((image) => image.format));
    const fallback = formats.has('WebP') && (formats.has('PNG') || formats.has('JPEG'));
    let hint = 'Bake everything into one base-colour atlas; drop normal, roughness and metal maps.';
    if (formats.has('KTX2')) hint = NO_KTX2;
    else if (fallback) {
      hint = 'Turn off "WebP fallback" in the Blender exporter: it adds a PNG or JPEG copy.';
    }
    report.fail('texture', `${textures.length} textures: ${names.join(', ')}`, hint);
    return;
  }
  const [image] = textures;
  if (!TEXTURE_FORMATS.includes(image.format)) {
    report.fail(
      'texture',
      `${names[0]}: not WebP`,
      image.format === 'KTX2' ? NO_KTX2 : 'Set Images to WebP in the exporter.',
    );
    return;
  }
  const side = LIMITS.maxTextureSide;
  if (!(image.width > 0 && image.height > 0)) {
    report.fail('texture', `${names[0]}: size unreadable`, 'Export the atlas again as WebP.');
    return;
  }
  if (image.width > side || image.height > side) {
    report.fail(
      'texture',
      `${names[0]}: too big`,
      'Scale the atlas to 1024 x 1024 or smaller before export.',
    );
    return;
  }
  report.pass('texture', names[0]);
}

function checkSkeleton(skins, joints, report) {
  if (skins.length === 0) {
    report.fail(
      'skeleton',
      'no skin: the meshes are not rigged',
      'Parent the meshes to the armature with Armature Deform, then export with skinning.',
    );
    return;
  }
  // Several skins over the same bones are fine: gltf-transform's quantize makes one per mesh.
  const problems = [];
  if (skins.some((skin) => !sameSkeleton(skin, joints))) {
    problems.push(`${skins.length} skins with different bones`);
  }
  if (joints.length > LIMITS.maxBones) problems.push(`${joints.length} bones`);
  if (problems.length > 0) {
    report.fail(
      'skeleton',
      problems.join(', '),
      joints.length > LIMITS.maxBones
        ? 'Remove bones: tick Ignore Leaf Bones on FBX import and Export Deformation Bones Only.'
        : 'Rig every mesh to one armature.',
    );
    return;
  }
  const shared = skins.length > 1 ? ` (${skins.length} skins, one skeleton)` : '';
  report.pass('skeleton', `${joints.length} bones${shared}`);
}

/** True when every joint of `skin` is one of `joints` (the main mesh's bones). */
function sameSkeleton(skin, joints) {
  if (!skin) return false;
  const known = new Set(joints);
  return skin.listJoints().every((joint) => known.has(joint));
}

/** Maps stripped bone names to joint nodes, and fills the bone-name row. */
function checkBones(joints, report, info) {
  const bones = new Map();
  const duplicates = new Set();
  for (const joint of joints) {
    const name = joint.getName().replace(MIXAMO_PREFIX, '');
    if (bones.has(name)) duplicates.add(name);
    else bones.set(name, joint);
  }
  if (joints.length === 0) {
    report.skip('bones', 'no skeleton');
    return bones;
  }
  const missing = REQUIRED_BONES.filter((name) => !bones.has(name));
  info.missingBones = missing;
  const problems = [];
  const renames = [];
  if (missing.length > 0) {
    problems.push(`missing ${missing.join(', ')}`);
    for (const name of missing) {
      const near = joints.find((joint) => looseName(joint.getName()) === looseName(name));
      const prefix = near?.getName().match(MIXAMO_PREFIX)?.[0] ?? '';
      if (near) renames.push(`"${near.getName()}" to "${prefix}${name}"`);
    }
  }
  if (duplicates.size > 0) problems.push(`duplicate names: ${[...duplicates].join(', ')}`);
  if (problems.length > 0) {
    report.fail(
      'bones',
      problems.join('; '),
      renames.length > 0
        ? `Rename ${renames.join(', ')}.`
        : 'Use Mixamo bone names; see the table in docs/avatar-contract.md.',
    );
    return bones;
  }
  report.pass('bones', `all ${REQUIRED_BONES.length} required bones`);
  return bones;
}

function checkHeight(main, report, info) {
  if (main.vertices === 0) {
    report.fail('height', 'no mesh', 'Export the character mesh with the armature.');
    report.skip('origin', 'no mesh');
    return;
  }
  const { min, max } = main.box;
  const height = max[1] - min[1];
  info.height = round(height);
  info.feetY = round(min[1]);
  const heightText = `${fixed(height)} m`;
  if (Math.abs(height - LIMITS.height) <= LIMITS.heightTolerance + 1e-9) {
    report.pass('height', heightText);
  } else {
    const extentZ = max[2] - min[2];
    let hint = 'Scale the character to 1.80 m tall.';
    if (height > 50 || extentZ > 50) {
      hint = 'It looks like centimetres. Scale the character to 1.80 m (metres).';
    } else if (extentZ > height && Math.abs(extentZ - LIMITS.height) <= 0.3) {
      hint = 'The character lies along Z. Export with +Y Up on.';
    }
    report.fail('height', heightText, hint);
  }
  const cx = (min[0] + max[0]) / 2;
  const cz = (min[2] + max[2]) / 2;
  const originText = `feet at y = ${fixed(min[1])} m, centre at x ${fixed(cx)}, z ${fixed(cz)}`;
  const offset = LIMITS.maxCentreOffset;
  if (Math.abs(min[1]) <= LIMITS.maxFeetY && Math.abs(cx) <= offset && Math.abs(cz) <= offset) {
    report.pass('origin', originText);
  } else {
    report.fail(
      'origin',
      originText,
      'Move the character so it stands on the origin, with its feet at y = 0.',
    );
  }
}

function checkAxes(bones, rest, report) {
  const missing = ['Hips', 'Head', 'LeftArm', 'RightArm'].filter((name) => !bones.has(name));
  if (missing.length > 0) {
    report.skip('axes', `needs the ${missing.join(', ')} bone${missing.length > 1 ? 's' : ''}`);
    return;
  }
  const at = (name) => translationOf(rest(bones.get(name)));
  const up = normalize(sub(at('Head'), at('Hips')));
  const left = normalize(sub(at('LeftArm'), at('RightArm')));
  const forward = normalize(cross(left, up));
  let toesForward = true;
  for (const side of ['Left', 'Right']) {
    const toe = bones.get(`${side}ToeBase`);
    const foot = bones.get(`${side}Foot`);
    if (toe && foot && translationOf(rest(toe))[2] - translationOf(rest(foot))[2] <= 0.02) {
      toesForward = false;
    }
  }
  const upOk = up[1] >= LIMITS.minAxisDot;
  const facingOk = left[0] >= LIMITS.minAxisDot && toesForward;
  const detail = `up ${axisName(up)}, facing ${axisName(forward)}${toesForward ? '' : ', toes point back'}`;
  if (upOk && facingOk) {
    report.pass('axes', detail);
    return;
  }
  report.fail(
    'axes',
    detail,
    upOk
      ? 'Turn the character to face -Y in Blender (its face shows in Front view, numpad 1).'
      : 'Export with +Y Up on, and stand the character upright along Blender Z.',
  );
}

/** Finds each socket node and fills the socket row. Returns name -> node for unique sockets. */
function checkSockets(nodes, root, report) {
  const found = new Map();
  const problems = [];
  const hints = [];
  const bones = new Set(root.listSkins().flatMap((skin) => skin.listJoints()));
  // Only empties can be near misses: renaming a bone or a mesh to a socket name breaks it.
  const empties = nodes.filter((node) => !bones.has(node) && !node.getMesh());
  for (const [name, bone] of Object.entries(SOCKETS)) {
    const matches = nodes.filter((node) => node.getName() === name);
    const meshClash = root.listMeshes().some((mesh) => mesh.getName() === name);
    if (matches.length === 0) {
      const near = empties.find((node) => looseName(node.getName()).includes(looseName(name)));
      problems.push(`no ${name}`);
      hints.push(
        near
          ? `Rename "${near.getName()}" to "${name}".`
          : `Add an empty called ${name} under the ${bone} bone.`,
      );
      continue;
    }
    if (matches.length > 1 || meshClash) {
      problems.push(`${name} is used more than once`);
      hints.push(`Only the socket may be called ${name}; rename the other objects or meshes.`);
      continue;
    }
    const [node] = matches;
    const underBone = hasAncestor(node, (p) => p.getName().replace(MIXAMO_PREFIX, '') === bone);
    if (!underBone) {
      problems.push(`${name} is not under ${bone}`);
      hints.push(`Parent ${name} to the ${bone} bone (Ctrl+P > Bone in Blender).`);
      continue;
    }
    found.set(name, node);
  }
  if (problems.length > 0) report.fail('sockets', problems.join('; '), hints.join(' '));
  else report.pass('sockets', 'hand_r under RightHand, head under Head');
  return found;
}

function checkAim(hand, ads, report) {
  if (!hand || !ads) {
    report.skip('aim', hand ? 'no ads clip' : 'no usable hand_r socket');
    return;
  }
  const range = clipRange(ads);
  const world = range ? clipPose(ads, range.start) : createPose(null);
  const m = world(hand);
  const barrel = normalize([m[8], m[9], m[10]]);
  const top = normalize([m[4], m[5], m[6]]);
  const barrelDeg = degrees(Math.acos(clamp(barrel[2], -1, 1)));
  const topDeg = degrees(Math.acos(clamp(top[1], -1, 1)));
  const detail = `barrel ${barrelDeg.toFixed(0)} deg off ahead, top ${topDeg.toFixed(0)} deg off up`;
  if (barrelDeg <= LIMITS.maxAimDegrees && top[1] >= LIMITS.minAimUp) {
    report.pass('aim', detail);
    return;
  }
  report.fail(
    'aim',
    detail,
    'In the ads pose, rotate hand_r to match the world axes: in Blender, -Y ahead and +Z up.',
  );
}

function checkMaterials(main, far, report, info) {
  const all = new Set([...main.materials, ...far.materials]);
  const names = [...all].map((material) => (material ? material.getName() : '(no material)'));
  info.materials = names;
  if (all.size === 0) {
    report.skip('materials', 'no mesh');
    return;
  }
  const problems = [];
  const hints = [];
  if (all.size > LIMITS.maxMaterials) {
    problems.push(`${all.size} materials: ${names.join(', ')}`);
    hints.push('Merge into at most 2 materials on one atlas: tint and one other.');
  }
  if (all.has(null)) {
    problems.push('some faces have no material');
    hints.push('Give every face a material.');
  }
  const isTint = (material) => material?.getName() === TINT_MATERIAL;
  if (![...all].some(isTint)) {
    const near = names.find((name) => looseName(name).includes(TINT_MATERIAL));
    problems.push('no material named tint');
    hints.push(near ? `Rename "${near}" to "tint".` : 'Name the team-colour material "tint".');
  } else {
    if (main.vertices > 0 && ![...main.materials].some(isTint)) {
      problems.push('the full mesh does not use tint');
      hints.push('Give the team-coloured faces of the full mesh the tint material.');
    }
    if (far.vertices > 0 && ![...far.materials].some(isTint)) {
      problems.push('the far version does not use tint');
      hints.push('Give the team-coloured faces of the far version the tint material.');
    }
  }
  if (problems.length > 0) report.fail('materials', problems.join('; '), hints.join(' '));
  else report.pass('materials', names.join(', '));
}

function checkTriangles(main, report, info) {
  info.triangles = main.triangles;
  const detail = `${main.triangles.toLocaleString('en-US')} triangles`;
  if (main.vertices === 0) report.skip('triangles', 'no mesh');
  else if (main.triangles <= LIMITS.maxTriangles) report.pass('triangles', detail);
  else {
    report.fail(
      'triangles',
      detail,
      'Reduce the full mesh to 10,000 triangles or fewer (Decimate modifier).',
    );
  }
}

function checkFar(farNodes, main, far, joints, report, info) {
  info.farTriangles = far.triangles;
  if (farNodes.length === 0) {
    report.fail(
      'far',
      'no far version',
      'Add a simpler copy of the mesh, at most 2,500 triangles, whose object name ends in _far.',
    );
    return;
  }
  const problems = [];
  const hints = [];
  const names = farNodes.map((node) => node.getName()).join(', ');
  if (far.triangles > LIMITS.maxFarTriangles) {
    problems.push(`${far.triangles.toLocaleString('en-US')} triangles`);
    hints.push('Reduce the far version to 2,500 triangles or fewer.');
  }
  if (joints.length > 0 && farNodes.some((node) => !sameSkeleton(node.getSkin(), joints))) {
    problems.push('not skinned to the main armature');
    hints.push('Skin the far version to the same armature as the full mesh.');
  }
  if (far.vertices > 0 && main.vertices > 0) {
    const diff = Math.abs(far.box.max[1] - far.box.min[1] - (main.box.max[1] - main.box.min[1]));
    if (diff > LIMITS.maxFarHeightDiff) {
      problems.push(`height differs from the full mesh by ${diff.toFixed(2)} m`);
      hints.push('Keep the far version the same height as the full mesh.');
    }
  }
  const detail = `${far.triangles.toLocaleString('en-US')} triangles in ${names}`;
  if (problems.length > 0) report.fail('far', `${problems.join('; ')} (${names})`, hints.join(' '));
  else report.pass('far', detail);
}

function checkClips(clips, report) {
  const problems = [];
  const renames = [];
  const missing = [];
  for (const name of REQUIRED_CLIPS) {
    const list = clips.get(name);
    if (!list) {
      missing.push(name);
      const near = [...clips.keys()].find((other) => looseName(other) === looseName(name));
      if (near) renames.push(`"${near}" to "${name}"`);
      continue;
    }
    if (list.length > 1) problems.push(`${list.length} clips named ${name}`);
    const range = clipRange(list[0]);
    if (!range || range.end - range.start <= 0) problems.push(`${name} has no length`);
  }
  if (missing.length > 0) problems.unshift(`missing ${missing.join(', ')}`);
  const extra = [...clips.keys()].filter((name) => !REQUIRED_CLIPS.includes(name));
  if (problems.length > 0) {
    report.fail(
      'clips',
      problems.join('; '),
      renames.length > 0
        ? `Rename ${renames.join(', ')}.`
        : 'Name each Blender action exactly as in the clip list; export with Mode: Actions.',
    );
    return;
  }
  report.pass(
    'clips',
    `all ${REQUIRED_CLIPS.length}${extra.length > 0 ? ` (+${extra.length} extra)` : ''}`,
  );
}

function checkInPlace(hips, clip, report) {
  if (!hips) {
    report.skip('in-place', 'no Hips bone');
    return;
  }
  const parts = [];
  let worst = 0;
  for (const name of IN_PLACE_CLIPS) {
    const anim = clip(name);
    const range = anim && clipRange(anim);
    if (!range) continue;
    const a = translationOf(clipPose(anim, range.start)(hips));
    const b = translationOf(clipPose(anim, range.end)(hips));
    const drift = Math.hypot(b[0] - a[0], b[2] - a[2]);
    worst = Math.max(worst, drift);
    parts.push(`${name} ${drift.toFixed(2)} m`);
  }
  if (parts.length === 0) {
    report.skip('in-place', 'no walk, sprint or crouch_walk clip');
    return;
  }
  const detail = `hips travel: ${parts.join(', ')}`;
  if (worst <= LIMITS.maxInPlaceDrift) report.pass('in-place', detail);
  else {
    report.fail(
      'in-place',
      detail,
      'Use In Place clips (Mixamo: tick In Place), or remove the forward motion of the hips.',
    );
  }
}

function checkHead(mainNodes, skin, headBone, clip, rest, report, info) {
  const centre = skin && headBone ? headCentre(mainNodes, headBone) : null;
  if (!centre) {
    const why = !skin ? 'no skeleton' : !headBone ? 'no Head bone' : 'no vertices on the Head bone';
    report.skip('head-stand', why);
    report.skip('head-crouch', why);
    return;
  }
  const headAt = (world) => transformPoint(world(headBone), centre);
  const idle = clip('idle');
  const idleRange = idle && clipRange(idle);
  const stand = headAt(idleRange ? clipPose(idle, idleRange.start) : rest)[1];
  info.headStand = round(stand);
  lineUp(
    'head-stand',
    stand,
    LIMITS.standHead,
    idleRange ? '' : ' (rest pose: no idle clip)',
    report,
  );
  const crouch = clip('crouch_idle');
  const crouchRange = crouch && clipRange(crouch);
  if (!crouchRange) {
    report.skip('head-crouch', 'no crouch_idle clip');
    return;
  }
  const crouched = headAt(clipPose(crouch, crouchRange.start))[1];
  info.headCrouch = round(crouched);
  lineUp('head-crouch', crouched, LIMITS.crouchHead, '', report);
}

function lineUp(id, y, target, note, report) {
  const tol = LIMITS.headTolerance;
  const detail = `${y.toFixed(2)} m${note}; ${(target - tol).toFixed(2)} to ${(target + tol).toFixed(2)} passes`;
  if (Math.abs(y - target) <= tol + 1e-9) {
    report.pass(id, detail);
    return;
  }
  report.fail(
    id,
    detail,
    id === 'head-stand'
      ? 'Adjust the idle pose or the head so the head centre sits at 1.68 m.'
      : 'Make the crouch deeper or shallower so the head centre sits at 1.05 m.',
  );
}

/**
 * The middle of the bounding box of vertices weighted mostly to the Head bone or its children,
 * in the Head joint's own space (bind pose). Works across several skins over the same bones.
 */
function headCentre(mainNodes, headBone) {
  const box = emptyBox();
  const p = [0, 0, 0];
  const q = [0, 0, 0];
  const j4 = [0, 0, 0, 0];
  const w4 = [0, 0, 0, 0];
  for (const node of mainNodes) {
    const skin = node.getSkin();
    const joints = skin ? skin.listJoints() : [];
    const headIndex = joints.indexOf(headBone);
    if (headIndex < 0) continue;
    const headSet = new Set();
    for (const [index, joint] of joints.entries()) {
      if (joint === headBone || hasAncestor(joint, (parent) => parent === headBone)) {
        headSet.add(index);
      }
    }
    const ibm = skin.getInverseBindMatrices();
    const toHead = ibm ? ibm.getElement(headIndex, new Array(16).fill(0)) : IDENTITY;
    for (const prim of node.getMesh().listPrimitives()) {
      const position = prim.getAttribute('POSITION');
      const sets = influenceSets(prim);
      if (!position || sets.length === 0) continue;
      for (let v = 0; v < position.getCount(); v++) {
        let best = -1;
        let bestWeight = 0;
        for (const [jointsAttr, weightsAttr] of sets) {
          jointsAttr.getElement(v, j4);
          weightsAttr.getElement(v, w4);
          for (let k = 0; k < 4; k++) {
            if (w4[k] > bestWeight) {
              bestWeight = w4[k];
              best = j4[k];
            }
          }
        }
        if (headSet.has(best)) expand(box, transformPoint(toHead, position.getElement(v, p), q));
      }
    }
  }
  if (box.count === 0) return null;
  return [0, 1, 2].map((i) => (box.min[i] + box.max[i]) / 2);
}

/** Rest-pose bounds, triangle count and materials of a group of mesh nodes. */
function measure(meshNodes, world) {
  const box = emptyBox();
  const materials = new Set();
  let triangles = 0;
  const p = [0, 0, 0];
  const out = [0, 0, 0];
  for (const node of meshNodes) {
    const skin = node.getSkin();
    const jointMats = skin ? jointMatrices(skin, world) : null;
    const nodeWorld = world(node);
    for (const prim of node.getMesh().listPrimitives()) {
      triangles += triangleCount(prim);
      materials.add(prim.getMaterial());
      const position = prim.getAttribute('POSITION');
      if (!position) continue;
      const sets = jointMats ? influenceSets(prim) : [];
      for (let v = 0; v < position.getCount(); v++) {
        position.getElement(v, p);
        if (sets.length > 0) skinPoint(p, v, sets, jointMats, out);
        else transformPoint(nodeWorld, p, out);
        expand(box, out);
      }
    }
  }
  return { box, vertices: box.count, triangles, materials };
}

function jointMatrices(skin, world) {
  const ibm = skin.getInverseBindMatrices();
  return skin
    .listJoints()
    .map((joint, i) =>
      multiply(world(joint), ibm ? ibm.getElement(i, new Array(16).fill(0)) : IDENTITY),
    );
}

/** [JOINTS_n, WEIGHTS_n] accessor pairs of a primitive. */
function influenceSets(prim) {
  const sets = [];
  for (let n = 0; ; n++) {
    const joints = prim.getAttribute(`JOINTS_${n}`);
    const weights = prim.getAttribute(`WEIGHTS_${n}`);
    if (!joints || !weights) return sets;
    sets.push([joints, weights]);
  }
}

const skinJ4 = [0, 0, 0, 0];
const skinW4 = [0, 0, 0, 0];

function skinPoint(p, v, sets, jointMats, out) {
  let x = 0;
  let y = 0;
  let z = 0;
  let total = 0;
  for (const [jointsAttr, weightsAttr] of sets) {
    jointsAttr.getElement(v, skinJ4);
    weightsAttr.getElement(v, skinW4);
    for (let k = 0; k < 4; k++) {
      const w = skinW4[k];
      const m = jointMats[skinJ4[k]];
      if (!(w > 0) || !m) continue;
      x += w * (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]);
      y += w * (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]);
      z += w * (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]);
      total += w;
    }
  }
  if (total > 0) {
    out[0] = x / total;
    out[1] = y / total;
    out[2] = z / total;
  } else {
    out[0] = p[0];
    out[1] = p[1];
    out[2] = p[2];
  }
  return out;
}

function triangleCount(prim) {
  const indices = prim.getIndices();
  const position = prim.getAttribute('POSITION');
  const count = indices ? indices.getCount() : position ? position.getCount() : 0;
  const mode = prim.getMode();
  if (mode === 4) return Math.floor(count / 3);
  if (mode === 5 || mode === 6) return Math.max(0, count - 2);
  return 0;
}

// Clips.

function clipRange(anim) {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const sampler of anim.listSamplers()) {
    const input = sampler.getInput();
    if (!input || input.getCount() === 0) continue;
    start = Math.min(start, input.getScalar(0));
    end = Math.max(end, input.getScalar(input.getCount() - 1));
  }
  return start <= end ? { start, end } : null;
}

/** World matrices with the clip's translation, rotation and scale tracks applied at time t. */
function clipPose(anim, t) {
  const overrides = new Map();
  for (const channel of anim.listChannels()) {
    const node = channel.getTargetNode();
    const path = channel.getTargetPath();
    const sampler = channel.getSampler();
    if (!node || !sampler || !TRS_PATHS.has(path)) continue;
    const value = sampleAnimationSampler(sampler, t);
    if (!value) continue;
    if (path === 'rotation') normalizeQuat(value);
    const entry = overrides.get(node) ?? {};
    entry[path] = value;
    overrides.set(node, entry);
  }
  return createPose(overrides);
}

/**
 * Samples a glTF animation sampler at time t (clamped to its keys). LINEAR quaternion tracks
 * (4 components) slerp; CUBICSPLINE uses Hermite tangents scaled by the key interval.
 * @param {import('@gltf-transform/core').AnimationSampler} sampler
 * @param {number} t seconds
 * @returns {number[] | null} null when the sampler has no keys
 */
export function sampleAnimationSampler(sampler, t) {
  const input = sampler.getInput();
  const output = sampler.getOutput();
  if (!input || !output || input.getCount() === 0) return null;
  const interpolation = sampler.getInterpolation() || 'LINEAR';
  const cubic = interpolation === 'CUBICSPLINE';
  const size = output.getElementSize();
  const value = (k) => output.getElement(cubic ? 3 * k + 1 : k, new Array(size).fill(0));
  const n = input.getCount();
  if (n === 1 || t <= input.getScalar(0)) return value(0);
  if (t >= input.getScalar(n - 1)) return value(n - 1);
  let k = 0;
  while (k < n - 2 && input.getScalar(k + 1) <= t) k++;
  const t0 = input.getScalar(k);
  const dt = input.getScalar(k + 1) - t0;
  const u = dt > 0 ? (t - t0) / dt : 0;
  if (interpolation === 'STEP') return value(k);
  const a = value(k);
  const b = value(k + 1);
  if (cubic) {
    const m0 = output.getElement(3 * k + 2, new Array(size).fill(0));
    const m1 = output.getElement(3 * (k + 1), new Array(size).fill(0));
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    const out = a.map((av, i) => h00 * av + h10 * dt * m0[i] + h01 * b[i] + h11 * dt * m1[i]);
    return size === 4 ? normalizeQuat(out) : out;
  }
  if (size === 4) return slerp(a, b, u);
  return a.map((av, i) => av + (b[i] - av) * u);
}

// Images.

/**
 * Reads an image's format and size from its first bytes.
 * @param {Uint8Array | null} bytes
 * @returns {{ format: 'WebP' | 'KTX2' | 'PNG' | 'JPEG' | 'AVIF' | 'unknown', width: number,
 *   height: number }}
 */
export function sniffImage(bytes) {
  const none = { format: 'unknown', width: 0, height: 0 };
  if (!bytes || bytes.byteLength < 12) return none;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (offset, length) =>
    String.fromCharCode(...bytes.subarray(offset, Math.min(offset + length, bytes.byteLength)));
  const has = (length) => bytes.byteLength >= length;
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const chunk = ascii(12, 4);
    if (chunk === 'VP8 ' && has(30)) {
      return {
        format: 'WebP',
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
      };
    }
    if (chunk === 'VP8L' && has(25)) {
      const bits = view.getUint32(21, true);
      return { format: 'WebP', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X' && has(30)) {
      const u24 = (o) => bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16);
      return { format: 'WebP', width: u24(24) + 1, height: u24(27) + 1 };
    }
    return { format: 'WebP', width: 0, height: 0 };
  }
  const KTX2 = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a];
  if (has(28) && KTX2.every((b, i) => bytes[i] === b)) {
    return { format: 'KTX2', width: view.getUint32(20, true), height: view.getUint32(24, true) };
  }
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (PNG.every((b, i) => bytes[i] === b)) {
    return has(24)
      ? { format: 'PNG', width: view.getUint32(16), height: view.getUint32(20) }
      : { format: 'PNG', width: 0, height: 0 };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return { format: 'JPEG', ...jpegSize(bytes, view) };
  if (ascii(4, 4) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 4))) {
    return { format: 'AVIF', width: 0, height: 0 };
  }
  return none;
}

function jpegSize(bytes, view) {
  let offset = 2;
  while (offset + 9 < bytes.byteLength) {
    if (bytes[offset] !== 0xff) return { width: 0, height: 0 };
    const marker = bytes[offset + 1];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return { width: view.getUint16(offset + 7), height: view.getUint16(offset + 5) };
    offset += 2 + view.getUint16(offset + 2);
  }
  return { width: 0, height: 0 };
}

function describeImage(image) {
  return image.width > 0 ? `${image.width}x${image.height} ${image.format}` : image.format;
}

// Report output and command line.

/**
 * A readable table of one result.
 * @param {AvatarResult} result
 * @param {string} [label] the file name to print
 */
export function formatReport(result, label = 'avatar') {
  const idWidth = Math.max(...result.checks.map((check) => check.id.length));
  const labelWidth = Math.max(...result.checks.map((check) => check.label.length));
  const lines = [`avatar-check: ${label}`];
  for (const check of result.checks) {
    const status = check.status.toUpperCase().padEnd(4);
    lines.push(
      `  ${status}  ${check.id.padEnd(idWidth)}  ${check.label.padEnd(labelWidth)}  ${check.detail}`.trimEnd(),
    );
    if (check.hint) lines.push(`        fix: ${check.hint}`);
  }
  if (result.info.error) lines.push(`  ERROR ${result.info.error}`);
  const total = result.checks.length;
  const failed = result.checks.filter((check) => check.status === 'fail').length;
  const skipped = result.checks.filter((check) => check.status === 'skip').length;
  if (result.ok) lines.push(`  PASS  all ${total} checks passed`);
  else {
    const skips = skipped > 0 ? `, ${skipped} skipped` : '';
    lines.push(`  FAIL  ${failed} of ${total} checks failed${skips}`);
  }
  return lines.join('\n');
}

const USAGE = `Usage: node tools/net/avatar-check.mjs [--json] <file.glb> [...]
Checks player avatars against docs/avatar-contract.md.
  --json   print the results as JSON
Exit code: 0 when every file passes, 1 when a check fails, 2 for bad arguments.
`;

/**
 * The command line. Returns the exit code.
 * @param {string[]} argv arguments after the script name
 * @param {{ stdout?: { write(s: string): unknown }, stderr?: { write(s: string): unknown } }} [io]
 * @returns {Promise<number>}
 */
export async function main(argv, io = {}) {
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  const files = [];
  let json = false;
  for (const arg of argv) {
    if (arg === '--json') json = true;
    else if (arg === '-h' || arg === '--help') {
      stdout.write(USAGE);
      return 0;
    } else if (arg.startsWith('-')) {
      stderr.write(`avatar-check: unknown option ${arg}\n${USAGE}`);
      return 2;
    } else files.push(arg);
  }
  if (files.length === 0) {
    stderr.write(USAGE);
    return 2;
  }
  const results = [];
  for (const file of files) {
    let result;
    try {
      result = await checkAvatar(readFileSync(file));
    } catch (error) {
      result = unreadable(error);
    }
    results.push({ file, ...result });
  }
  const ok = results.every((result) => result.ok);
  if (json) stdout.write(`${JSON.stringify({ ok, results }, null, 2)}\n`);
  else stdout.write(`${results.map((result) => formatReport(result, result.file)).join('\n\n')}\n`);
  return ok ? 0 : 1;
}

function unreadable(error) {
  const report = createReport();
  report.fail(
    'file',
    `cannot read the file: ${error?.code ?? messageOf(error)}`,
    'Check the path.',
  );
  report.skipRest('the file could not be read');
  return { ok: false, checks: report.checks, info: { bytes: 0 } };
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error) => {
      process.stderr.write(`avatar-check: ${error?.stack ?? error}\n`);
      process.exitCode = 2;
    },
  );
}

// Small helpers.

function isGlb(bytes) {
  return (
    bytes.byteLength >= 20 &&
    bytes[0] === 0x67 &&
    bytes[1] === 0x6c &&
    bytes[2] === 0x54 &&
    bytes[3] === 0x46
  );
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

/** Lower case, without a `name|` prefix, a `mixamorig:` prefix, a `.001` suffix or punctuation. */
function looseName(name) {
  return name
    .toLowerCase()
    .replace(/^.*\|/, '')
    .replace(MIXAMO_PREFIX, '')
    .replace(/\.\d{3}$/, '')
    .replace(/[^a-z0-9]/g, '');
}

function hasAncestor(node, test) {
  for (let parent = node.getParentNode(); parent; parent = parent.getParentNode()) {
    if (test(parent)) return true;
  }
  return false;
}

/** Memoised world matrices; `overrides` maps nodes to animated { translation, rotation, scale }. */
function createPose(overrides) {
  const cache = new Map();
  const world = (node) => {
    const cached = cache.get(node);
    if (cached) return cached;
    const o = overrides?.get(node);
    const local = compose(
      o?.translation ?? node.getTranslation(),
      o?.rotation ?? node.getRotation(),
      o?.scale ?? node.getScale(),
    );
    const parent = node.getParentNode();
    const matrix = parent ? multiply(world(parent), local) : local;
    cache.set(node, matrix);
    return matrix;
  };
  return world;
}

/** Column-major matrix from translation, unit quaternion [x, y, z, w] and scale. */
function compose(t, q, s) {
  const [x, y, z, w] = q;
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0],
    (xy + wz) * s[0],
    (xz - wy) * s[0],
    0,
    (xy - wz) * s[1],
    (1 - (xx + zz)) * s[1],
    (yz + wx) * s[1],
    0,
    (xz + wy) * s[2],
    (yz - wx) * s[2],
    (1 - (xx + yy)) * s[2],
    0,
    t[0],
    t[1],
    t[2],
    1,
  ];
}

function multiply(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[row] * b[col * 4] +
        a[4 + row] * b[col * 4 + 1] +
        a[8 + row] * b[col * 4 + 2] +
        a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function transformPoint(m, p, out = [0, 0, 0]) {
  const [x, y, z] = p;
  out[0] = m[0] * x + m[4] * y + m[8] * z + m[12];
  out[1] = m[1] * x + m[5] * y + m[9] * z + m[13];
  out[2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  return out;
}

function translationOf(m) {
  return [m[12], m[13], m[14]];
}

function slerp(a, b, u) {
  let [bx, by, bz, bw] = b;
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cos < 0) {
    cos = -cos;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  let k0 = 1 - u;
  let k1 = u;
  if (1 - cos > 1e-6) {
    const omega = Math.acos(Math.min(cos, 1));
    const sin = Math.sin(omega);
    k0 = Math.sin((1 - u) * omega) / sin;
    k1 = Math.sin(u * omega) / sin;
  }
  return normalizeQuat([
    k0 * a[0] + k1 * bx,
    k0 * a[1] + k1 * by,
    k0 * a[2] + k1 * bz,
    k0 * a[3] + k1 * bw,
  ]);
}

function normalizeQuat(q) {
  const length = Math.hypot(q[0], q[1], q[2], q[3]);
  if (length > 0) for (let i = 0; i < 4; i++) q[i] /= length;
  else q.splice(0, 4, 0, 0, 0, 1);
  return q;
}

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalize(v) {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length > 0 ? [v[0] / length, v[1] / length, v[2] / length] : [0, 0, 0];
}

/** The world axis a direction is closest to, such as "+Y" or "-Z". */
function axisName(v) {
  let best = 0;
  for (let i = 1; i < 3; i++) if (Math.abs(v[i]) > Math.abs(v[best])) best = i;
  return `${v[best] < 0 ? '-' : '+'}${'XYZ'[best]}`;
}

function emptyBox() {
  return {
    min: [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
    max: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
    count: 0,
  };
}

function expand(box, p) {
  for (let i = 0; i < 3; i++) {
    if (p[i] < box.min[i]) box.min[i] = p[i];
    if (p[i] > box.max[i]) box.max[i] = p[i];
  }
  box.count++;
}

function clamp(value, lo, hi) {
  return Math.min(Math.max(value, lo), hi);
}

function degrees(radians) {
  return (radians * 180) / Math.PI;
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}

/** Two decimals, without a "-0.00". */
function fixed(value) {
  const text = value.toFixed(2);
  return text === '-0.00' ? '0.00' : text;
}
