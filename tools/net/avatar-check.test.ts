/**
 * Tests for tools/net/avatar-check.mjs. Each test builds a small blocky avatar in memory with
 * gltf-transform: a 22-bone Mixamo skeleton, 14 boxes skinned one box per bone, a one-box far
 * version, the two sockets, a 64 x 64 WebP atlas and all 12 clips. Options break one rule at a
 * time.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Document,
  type Node as GltfNode,
  Logger,
  type Material,
  NodeIO,
} from '@gltf-transform/core';
import {
  EXTMeshoptCompression,
  EXTTextureWebP,
  KHRTextureBasisu,
} from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  checkAvatar,
  formatReport,
  main,
  sampleAnimationSampler,
  sniffImage,
} from './avatar-check.mjs';

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];
type Check = {
  id: string;
  label: string;
  status: 'pass' | 'fail' | 'skip';
  detail: string;
  hint?: string;
};
type Result = { ok: boolean; checks: Check[]; info: Record<string, unknown> };
type ImageKind = 'webp' | 'webp-2048' | 'png' | 'ktx2';
type Frame = { rotation?: Quat; scale?: number };

interface AvatarOptions {
  /** Bone-name prefix. Mixamo uses `mixamorig:`. */
  prefix?: string;
  /** An armature transform the bones and bind matrices make up for, as Mixamo through Blender. */
  armature?: Frame;
  /** Put the meshes under the armature node with their vertices in its space, as Blender does. */
  meshUnderArmature?: boolean;
  /** A transform over everything that nothing makes up for: a wrongly exported character. */
  turn?: Frame;
  meshTranslation?: Vec3;
  renameBones?: Record<string, string>;
  extraBones?: number;
  extraTriangles?: number;
  /** Extra triangles on the far version; null leaves the far version out. */
  farTriangles?: number | null;
  /** Adds a mesh rigged to a second, separate skeleton. */
  straySkin?: boolean;
  /** The bone hand_r sits under; null leaves hand_r out. */
  handParent?: string | null;
  handName?: string;
  handRotation?: Quat;
  headSocket?: boolean;
  materials?: string[];
  images?: ImageKind[];
  imagePadding?: number;
  omitClips?: string[];
  renameClips?: Record<string, string>;
  walkTravel?: number;
  crouchHipsY?: number;
  compress?: boolean;
}

const NO_TURN: Quat = [0, 0, 0, 1];
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const SIDES = [
  ['Left', 1],
  ['Right', -1],
] as const;

/** [bone, parent, offset from the parent in metres]. World positions: Hips 0.98 m, Head 1.58 m. */
const BONES: [string, string, Vec3][] = [
  ['Hips', '', [0, 0.98, 0]],
  ['Spine', 'Hips', [0, 0.1, 0]],
  ['Spine1', 'Spine', [0, 0.12, 0]],
  ['Spine2', 'Spine1', [0, 0.13, 0]],
  ['Neck', 'Spine2', [0, 0.17, 0]],
  ['Head', 'Neck', [0, 0.08, 0]],
  ...SIDES.flatMap(([side, x]): [string, string, Vec3][] => [
    [`${side}Shoulder`, 'Spine2', [0.05 * x, 0.12, 0]],
    [`${side}Arm`, `${side}Shoulder`, [0.12 * x, 0, 0]],
    [`${side}ForeArm`, `${side}Arm`, [0.27 * x, 0, 0]],
    [`${side}Hand`, `${side}ForeArm`, [0.25 * x, 0, 0]],
    [`${side}UpLeg`, 'Hips', [0.09 * x, -0.06, 0]],
    [`${side}Leg`, `${side}UpLeg`, [0, -0.42, 0]],
    [`${side}Foot`, `${side}Leg`, [0, -0.42, 0]],
    [`${side}ToeBase`, `${side}Foot`, [0, -0.06, 0.12]],
  ]),
];

type Box = { bone: string; min: Vec3; max: Vec3 };
const box = (bone: string, min: Vec3, max: Vec3): Box => ({ bone, min, max });
const mirror = (b: Box): Box =>
  box(b.bone.replace('Left', 'Right'), [-b.max[0], b.min[1], b.min[2]], [
    -b.min[0],
    ...b.max.slice(1),
  ] as Vec3);
const LEGS = [
  box('LeftUpLeg', [0.04, 0.5, -0.07], [0.16, 0.92, 0.07]),
  box('LeftLeg', [0.04, 0.08, -0.06], [0.15, 0.5, 0.06]),
];
const ARMS = [
  box('LeftArm', [0.17, 1.4, -0.05], [0.44, 1.5, 0.05]),
  box('LeftForeArm', [0.44, 1.4, -0.05], [0.69, 1.5, 0.05]),
  box('LeftHand', [0.69, 1.4, -0.05], [0.85, 1.5, 0.05]),
];
const FOOT = box('LeftFoot', [0.04, 0, -0.05], [0.15, 0.08, 0.2]);
/** Team-coloured: torso and legs. The head box spans 1.56 to 1.80 m, so its centre is 1.68 m. */
const TINT_BOXES = [
  box('Spine1', [-0.18, 0.92, -0.12], [0.18, 1.56, 0.12]),
  ...LEGS,
  ...LEGS.map(mirror),
];
const SKIN_BOXES = [
  box('Head', [-0.1, 1.56, -0.1], [0.1, 1.8, 0.12]),
  ...ARMS,
  ...ARMS.map(mirror),
];
const FEET = [FOOT, mirror(FOOT)];
const FAR_BOX = box('Hips', [-0.2, 0, -0.12], [0.2, 1.8, 0.12]);
/** Corner c of a box has x = bit 0, y = bit 1, z = bit 2. */
const BOX_CORNERS = [
  0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5, 0, 1, 5, 0, 5, 4, 2, 6, 7, 2, 7, 3, 0, 2, 3, 0, 3, 1, 4, 5, 7,
  4, 7, 6,
];
const MIME: Record<ImageKind, string> = {
  webp: 'image/webp',
  'webp-2048': 'image/webp',
  png: 'image/png',
  ktx2: 'image/ktx2',
};

const silent = new Logger(Logger.Verbosity.SILENT);
let writerPromise: Promise<NodeIO> | null = null;

function writer(): Promise<NodeIO> {
  writerPromise ??= MeshoptEncoder.ready.then(() =>
    new NodeIO()
      .setLogger(silent)
      .registerExtensions([EXTTextureWebP, KHRTextureBasisu, EXTMeshoptCompression])
      .registerDependencies({ 'meshopt.encoder': MeshoptEncoder }),
  );
  return writerPromise;
}

async function buildAvatar(options: AvatarOptions = {}): Promise<Uint8Array> {
  const doc = new Document().setLogger(silent);
  const buffer = doc.createBuffer();
  const scene = doc.createScene('Scene');
  doc.getRoot().setDefaultScene(scene);
  const accessor = (
    type: 'SCALAR' | 'VEC3' | 'VEC4' | 'MAT4',
    array: Float32Array<ArrayBuffer> | Uint16Array<ArrayBuffer>,
  ) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);

  let root: GltfNode | null = null;
  if (options.turn) {
    root = doc
      .createNode('Root')
      .setRotation(options.turn.rotation ?? NO_TURN)
      .setScale(uniform(options.turn.scale ?? 1));
    scene.addChild(root);
  }
  const addTop = (node: GltfNode) => {
    if (root) root.addChild(node);
    else scene.addChild(node);
  };

  // Bones: identity rotations, so every joint's world frame is the armature's rotation and scale.
  const armQ = options.armature?.rotation ?? NO_TURN;
  const armS = options.armature?.scale ?? 1;
  const toArmature = (v: Vec3) => scale3(rotate(conj(armQ), v), 1 / armS);
  const armature = doc.createNode('Armature').setRotation(armQ).setScale(uniform(armS));
  addTop(armature);
  const prefix = options.prefix ?? 'mixamorig:';
  const bones = new Map<string, { node: GltfNode; at: Vec3 }>();
  const boneList = [...BONES];
  for (let i = 0; i < (options.extraBones ?? 0); i++)
    boneList.push([`Extra${i}`, 'Head', [0, 0, 0]]);
  for (const [name, parent, offset] of boneList) {
    const up = bones.get(parent);
    const node = doc
      .createNode(prefix + (options.renameBones?.[name] ?? name))
      .setTranslation(toArmature(offset));
    (up?.node ?? armature).addChild(node);
    bones.set(name, { node, at: add3(up?.at ?? [0, 0, 0], offset) });
  }
  const boneNames = [...bones.keys()];

  // Bind matrices map the mesh node's space into each joint's space.
  const under = options.meshUnderArmature ?? false;
  const meshFrame = under ? trs([0, 0, 0], armQ, armS) : IDENTITY;
  const toMesh = (p: Vec3) => (under ? toArmature(p) : p);
  const skin = doc.createSkin('Armature');
  const bindMatrices: number[] = [];
  for (const { node, at } of bones.values()) {
    skin.addJoint(node);
    bindMatrices.push(...multiply(invertTrs(at, armQ, armS), meshFrame));
  }
  skin.setInverseBindMatrices(accessor('MAT4', new Float32Array(bindMatrices)));

  const images = options.images ?? ['webp'];
  if (images.some((kind) => kind.startsWith('webp'))) {
    doc.createExtension(EXTTextureWebP).setRequired(true);
  }
  if (images.includes('ktx2')) doc.createExtension(KHRTextureBasisu).setRequired(true);
  const textures = images.map((kind, i) =>
    doc
      .createTexture(`atlas${i}`)
      .setMimeType(MIME[kind])
      .setImage(makeImage(kind, options.imagePadding ?? 0)),
  );
  const materials = (options.materials ?? ['tint', 'skin']).map((name, i) =>
    doc
      .createMaterial(name)
      .setBaseColorTexture(textures[Math.min(i, textures.length - 1)] ?? null),
  );

  const primitive = (boxes: Box[], material: Material | undefined, extraTriangles = 0) => {
    const positions: number[] = [];
    const joints: number[] = [];
    const weights: number[] = [];
    const indices: number[] = [];
    for (const { bone, min, max } of boxes) {
      const base = positions.length / 3;
      for (let c = 0; c < 8; c++) {
        positions.push(
          ...toMesh([c & 1 ? max[0] : min[0], c & 2 ? max[1] : min[1], c & 4 ? max[2] : min[2]]),
        );
        joints.push(boneNames.indexOf(bone), 0, 0, 0);
        weights.push(1, 0, 0, 0);
      }
      for (const corner of BOX_CORNERS) indices.push(base + corner);
    }
    for (let i = 0; i < extraTriangles; i++) indices.push(0, 1, 2);
    return doc
      .createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(positions)))
      .setAttribute('JOINTS_0', accessor('VEC4', new Uint16Array(joints)))
      .setAttribute('WEIGHTS_0', accessor('VEC4', new Float32Array(weights)))
      .setIndices(accessor('SCALAR', new Uint16Array(indices)))
      .setMaterial(material ?? null);
  };
  const place = (node: GltfNode) => {
    if (under) armature.addChild(node);
    else addTop(node);
  };
  const [tint, other, third] = materials;
  const mesh = doc
    .createMesh('Body')
    .addPrimitive(primitive(TINT_BOXES, tint, options.extraTriangles ?? 0));
  if (third) mesh.addPrimitive(primitive(SKIN_BOXES, other)).addPrimitive(primitive(FEET, third));
  else mesh.addPrimitive(primitive([...SKIN_BOXES, ...FEET], other));
  place(
    doc
      .createNode('Body')
      .setMesh(mesh)
      .setSkin(skin)
      .setTranslation(options.meshTranslation ?? [0, 0, 0]),
  );
  if (options.farTriangles !== null) {
    const far = doc
      .createMesh('Body_far')
      .addPrimitive(primitive([FAR_BOX], tint, options.farTriangles ?? 0));
    place(doc.createNode('Body_far').setMesh(far).setSkin(skin));
  }
  if (options.straySkin) {
    // A prop rigged to a bone of its own, outside the character's skeleton.
    const bone = doc.createNode('PropBone').setTranslation([0, 1.2, 0]);
    addTop(bone);
    const propSkin = doc
      .createSkin('Prop')
      .addJoint(bone)
      .setInverseBindMatrices(accessor('MAT4', new Float32Array(trs([0, -1.2, 0], NO_TURN, 1))));
    // Joint 0 of the prop's skin: the box's bone name only picks index 0.
    const prop = primitive([box('Hips', [-0.05, 1.15, -0.05], [0.05, 1.25, 0.05])], tint);
    addTop(
      doc.createNode('Prop').setMesh(doc.createMesh('Prop').addPrimitive(prop)).setSkin(propSkin),
    );
  }

  // Sockets: hand_r's axes match the world's (barrel +Z, top +Y) when nothing turns the avatar.
  const handParent = options.handParent === undefined ? 'RightHand' : options.handParent;
  if (handParent) {
    const side = handParent.startsWith('Left') ? 1 : -1;
    const hand = doc
      .createNode(options.handName ?? 'hand_r')
      .setTranslation(toArmature([0.08 * side, 0, 0.03]))
      .setRotation(quatMultiply(conj(armQ), options.handRotation ?? NO_TURN));
    bones.get(handParent)?.node.addChild(hand);
  }
  if (options.headSocket !== false) {
    bones
      .get('Head')
      ?.node.addChild(doc.createNode('head').setTranslation(toArmature([0, 0.25, 0])));
  }

  // Clips.
  const clip = (
    name: string,
    bone: string,
    path: 'translation' | 'rotation',
    interpolation: 'LINEAR' | 'STEP' | 'CUBICSPLINE',
    times: number[],
    values: number[][],
  ) => {
    const node = bones.get(bone)?.node;
    if (!node || options.omitClips?.includes(name)) return;
    const sampler = doc
      .createAnimationSampler()
      .setInterpolation(interpolation)
      .setInput(accessor('SCALAR', new Float32Array(times)))
      .setOutput(accessor(path === 'rotation' ? 'VEC4' : 'VEC3', new Float32Array(values.flat())));
    const channel = doc
      .createAnimationChannel()
      .setTargetNode(node)
      .setTargetPath(path)
      .setSampler(sampler);
    doc
      .createAnimation(options.renameClips?.[name] ?? name)
      .addSampler(sampler)
      .addChannel(channel);
  };
  const travel = options.walkTravel ?? 0;
  const stand = toArmature([0, 0.98, 0]);
  const crouch = toArmature([0, options.crouchHipsY ?? 0.35, 0]);
  const flat = [0, 0, 0];
  const bend = axisAngle([1, 0, 0], 0.2);
  clip('idle', 'Hips', 'translation', 'LINEAR', [0, 1], [stand, stand]);
  const walkKeys = [stand, toArmature([0, 1, travel / 2]), toArmature([0, 0.98, travel])];
  clip('walk', 'Hips', 'translation', 'LINEAR', [0, 0.5, 1], walkKeys);
  const sprintKeys = [stand, toArmature([0, 1.02, 0]), stand];
  clip('sprint', 'Hips', 'translation', 'LINEAR', [0, 0.5, 1], sprintKeys);
  const crouchKeys = [flat, crouch, flat, flat, crouch, flat];
  clip('crouch_idle', 'Hips', 'translation', 'CUBICSPLINE', [0, 1], crouchKeys);
  clip('crouch_walk', 'Hips', 'translation', 'STEP', [0, 1], [crouch, crouch]);
  for (const name of ['jump', 'land', 'attack', 'reload', 'hit_reaction', 'knocked_down']) {
    clip(name, 'Spine', 'rotation', 'LINEAR', [0, 0.5, 1], [NO_TURN, bend, NO_TURN]);
  }
  clip('ads', 'Head', 'rotation', 'LINEAR', [0, 1], [NO_TURN, NO_TURN]);

  if (options.compress) await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  return (await writer()).writeBinary(doc);
}

// Images: only the headers matter to the checker.

function ascii(text: string): number[] {
  return [...text].map((char) => char.charCodeAt(0));
}

function riff(chunk: string, length: number): { bytes: Uint8Array; view: DataView } {
  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  bytes.set(ascii('RIFF'), 0);
  view.setUint32(4, length - 8, true);
  bytes.set(ascii(`WEBP${chunk}`), 8);
  view.setUint32(16, length - 20, true);
  return { bytes, view };
}

/** Lossless WebP header. */
function webp(width: number, height: number, padding = 0): Uint8Array {
  const { bytes, view } = riff('VP8L', 30 + padding);
  bytes[20] = 0x2f;
  view.setUint32(21, (width - 1) | ((height - 1) << 14), true);
  return bytes;
}

/** Lossy WebP header. */
function webpLossy(width: number, height: number): Uint8Array {
  const { bytes, view } = riff('VP8 ', 40);
  bytes.set([0x9d, 0x01, 0x2a], 23);
  view.setUint16(26, width, true);
  view.setUint16(28, height, true);
  return bytes;
}

/** Extended WebP header. */
function webpExtended(width: number, height: number): Uint8Array {
  const { bytes } = riff('VP8X', 40);
  const fields: [number, number][] = [
    [24, width - 1],
    [27, height - 1],
  ];
  for (const [offset, value] of fields) {
    bytes.set([value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff], offset);
  }
  return bytes;
}

function ktx2(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(80);
  const view = new DataView(bytes.buffer);
  bytes.set([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  view.setUint32(20, width, true);
  view.setUint32(24, height, true);
  return bytes;
}

function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33);
  const view = new DataView(bytes.buffer);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  view.setUint32(8, 13);
  bytes.set(ascii('IHDR'), 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  bytes.set([8, 6], 24);
  return bytes;
}

/** A JPEG start: SOI, a 16-byte APP0 segment, then SOF0 with the size. */
function jpeg(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(48);
  const view = new DataView(bytes.buffer);
  bytes.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10], 0);
  bytes.set([0xff, 0xc0, 0x00, 0x11, 0x08], 20);
  view.setUint16(25, height);
  view.setUint16(27, width);
  return bytes;
}

function makeImage(kind: ImageKind, padding: number): Uint8Array {
  if (kind === 'webp-2048') return webp(2048, 2048, padding);
  if (kind === 'png') return png(64, 64);
  if (kind === 'ktx2') return ktx2(64, 64);
  return webp(64, 64, padding);
}

// Small maths.

function uniform(s: number): Vec3 {
  return [s, s, s];
}

function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale3(v: Vec3, k: number): Vec3 {
  return [v[0] * k, v[1] * k, v[2] * k];
}

function axisAngle(axis: Vec3, radians: number): Quat {
  const s = Math.sin(radians / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(radians / 2)];
}

function conj(q: Quat): Quat {
  return [-q[0], -q[1], -q[2], q[3]];
}

function quatMultiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

function rotate(q: Quat, v: Vec3): Vec3 {
  const [x, y, z] = quatMultiply(quatMultiply(q, [v[0], v[1], v[2], 0]), conj(q));
  return [x, y, z];
}

/** Column-major T * R * S with a uniform scale. */
function trs(t: Vec3, q: Quat, s: number): number[] {
  const [x, y, z, w] = q;
  return [
    (1 - 2 * (y * y + z * z)) * s,
    2 * (x * y + w * z) * s,
    2 * (x * z - w * y) * s,
    0,
    2 * (x * y - w * z) * s,
    (1 - 2 * (x * x + z * z)) * s,
    2 * (y * z + w * x) * s,
    0,
    2 * (x * z + w * y) * s,
    2 * (y * z - w * x) * s,
    (1 - 2 * (x * x + y * y)) * s,
    0,
    t[0],
    t[1],
    t[2],
    1,
  ];
}

/** The inverse of trs(t, q, s). */
function invertTrs(t: Vec3, q: Quat, s: number): number[] {
  const back = conj(q);
  return trs(scale3(rotate(back, t), -1 / s), back, 1 / s);
}

function multiply(a: number[], b: number[]): number[] {
  const out: number[] = [];
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += (a[k * 4 + row] ?? 0) * (b[col * 4 + k] ?? 0);
      out.push(sum);
    }
  }
  return out;
}

// Result helpers.

async function check(options: AvatarOptions = {}): Promise<Result> {
  return checkAvatar(await buildAvatar(options));
}

function failed(result: Result): string[] {
  return result.checks.filter((c) => c.status === 'fail').map((c) => c.id);
}

function row(result: Result, id: string): Check {
  const found = result.checks.find((c) => c.id === id);
  if (!found) throw new Error(`no ${id} row`);
  return found;
}

/** Rewrites a GLB's JSON chunk. */
function patchJson(
  glb: Uint8Array,
  edit: (json: { extensionsUsed?: string[]; extensionsRequired?: string[] }) => void,
): Uint8Array {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLength)));
  edit(json);
  const text = new TextEncoder().encode(JSON.stringify(json));
  const padded = new Uint8Array(Math.ceil(text.length / 4) * 4).fill(0x20);
  padded.set(text);
  const rest = glb.subarray(20 + jsonLength);
  const out = new Uint8Array(20 + padded.length + rest.length);
  const outView = new DataView(out.buffer);
  out.set(glb.subarray(0, 12));
  outView.setUint32(8, out.length, true);
  outView.setUint32(12, padded.length, true);
  outView.setUint32(16, 0x4e4f534a, true);
  out.set(padded, 20);
  out.set(rest, 20 + padded.length);
  return out;
}

describe('checkAvatar', () => {
  it('passes an avatar that meets the contract', async () => {
    const glb = await buildAvatar();
    const result = await checkAvatar(glb);
    expect(result.ok, formatReport(result)).toBe(true);
    expect(result.checks).toHaveLength(17);
    expect(result.info).toMatchObject({ bones: 22, triangles: 168, farTriangles: 12, height: 1.8 });
    expect(result.info.headStand).toBeCloseTo(1.68, 3);
    expect(result.info.headCrouch).toBeCloseTo(1.05, 3);
    const copy = glb.slice().buffer;
    expect((await checkAvatar(copy)).ok).toBe(true);
  });

  it.each<[string, AvatarOptions]>([
    ['without the mixamorig: prefix', { prefix: '' }],
    [
      'with Mixamo centimetre bones under a turned armature, as Blender exports them',
      {
        armature: { rotation: axisAngle([1, 0, 0], Math.PI / 2), scale: 0.01 },
        meshUnderArmature: true,
      },
    ],
    ['with meshopt compression and quantization', { compress: true }],
    [
      'with meshopt on a Blender-style armature',
      {
        armature: { rotation: axisAngle([1, 0, 0], Math.PI / 2), scale: 0.01 },
        meshUnderArmature: true,
        compress: true,
      },
    ],
    [
      'when the skinned mesh node has a transform, which glTF ignores',
      { meshTranslation: [0, 0.5, 0] },
    ],
  ])('passes %s', async (_name, options) => {
    const result = await check(options);
    expect(result.ok, formatReport(result)).toBe(true);
  });

  it('passes optional extensions it does not know', async () => {
    const glb = patchJson(await buildAvatar(), (json) => {
      json.extensionsUsed = [...(json.extensionsUsed ?? []), 'EXT_foo'];
    });
    const result = await checkAvatar(glb);
    expect(result.ok, formatReport(result)).toBe(true);
  });

  it.each<[string, AvatarOptions, string[]]>([
    ['more than 64 bones', { extraBones: 43 }, ['skeleton']],
    ['a mesh rigged to a second skeleton', { straySkin: true }, ['skeleton']],
    ['a missing clip', { omitClips: ['reload'] }, ['clips']],
    ['three materials', { materials: ['tint', 'skin', 'boots'] }, ['materials']],
    ['a PNG atlas', { images: ['png'] }, ['texture']],
    ['an atlas over 1024', { images: ['webp-2048'] }, ['texture']],
    ['no texture', { images: [] }, ['texture']],
    ['more than 10,000 triangles', { extraTriangles: 9_900 }, ['triangles']],
    ['a far version over 2,500 triangles', { farTriangles: 2_600 }, ['far']],
    ['no far version', { farTriangles: null }, ['far']],
    ['hips that travel in walk', { walkTravel: 1.5 }, ['in-place']],
    ['a crouch that is too shallow', { crouchHipsY: 0.6 }, ['head-crouch']],
    ['hand_r turned sideways in ads', { handRotation: axisAngle([0, 1, 0], Math.PI / 2) }, ['aim']],
    ['hand_r under the left hand', { handParent: 'LeftHand' }, ['sockets']],
    ['no hand_r', { handParent: null }, ['sockets']],
    [
      'a character facing -Z',
      { turn: { rotation: axisAngle([0, 1, 0], Math.PI) } },
      ['axes', 'aim'],
    ],
    ['a file over 2 MB', { imagePadding: 2_100_000 }, ['file']],
  ])('fails %s', async (_name, options, expected) => {
    const result = await check(options);
    expect(failed(result), formatReport(result)).toEqual(expected);
  });

  it('spots centimetres', async () => {
    const result = await check({ turn: { scale: 100 } });
    expect(row(result, 'height')).toMatchObject({ status: 'fail', detail: '180.00 m' });
    expect(row(result, 'height').hint).toMatch(/centimetres/);
  });

  it('spots a character lying along Z', async () => {
    const result = await check({ turn: { rotation: axisAngle([1, 0, 0], Math.PI / 2) } });
    expect(row(result, 'height').hint).toMatch(/\+Y Up/);
    expect(row(result, 'axes').status).toBe('fail');
    expect(row(result, 'axes').detail).toMatch(/^up \+Z/);
    expect(row(result, 'axes').hint).toMatch(/\+Y Up/);
  });

  it('suggests renames for near misses', async () => {
    const clips = await check({ renameClips: { crouch_idle: 'Crouch Idle' } });
    expect(row(clips, 'clips')).toMatchObject({
      status: 'fail',
      detail: 'missing crouch_idle',
      hint: 'Rename "Crouch Idle" to "crouch_idle".',
    });
    expect(row(clips, 'head-crouch')).toMatchObject({
      status: 'skip',
      detail: 'no crouch_idle clip',
    });

    const bones = await check({ renameBones: { LeftArm: 'Left_Arm' } });
    expect(failed(bones)).toEqual(['bones']);
    expect(row(bones, 'bones')).toMatchObject({
      detail: 'missing LeftArm',
      hint: 'Rename "mixamorig:Left_Arm" to "mixamorig:LeftArm".',
    });
    expect(row(bones, 'axes').status).toBe('skip');

    const tint = await check({ materials: ['Tint', 'skin'] });
    expect(failed(tint)).toEqual(['materials']);
    expect(row(tint, 'materials').hint).toBe('Rename "Tint" to "tint".');

    const hand = await check({ handName: 'Hand_R.001' });
    expect(row(hand, 'sockets').hint).toBe('Rename "Hand_R.001" to "hand_r".');
  });

  it('never suggests renaming a bone to a socket name', async () => {
    const result = await check({ headSocket: false });
    expect(row(result, 'sockets')).toMatchObject({
      status: 'fail',
      detail: 'no head',
      hint: 'Add an empty called head under the Head bone.',
    });
  });

  it('names the WebP fallback when a PNG copy rides along', async () => {
    const result = await check({ images: ['webp', 'png'] });
    expect(row(result, 'texture')).toMatchObject({
      status: 'fail',
      detail: '2 textures: 64x64 WebP, 64x64 PNG',
    });
    expect(row(result, 'texture').hint).toMatch(/WebP fallback/);
  });

  it('fails a KTX2 atlas, which the game cannot decode', async () => {
    const result = await check({ images: ['ktx2'] });
    expect(failed(result), formatReport(result)).toEqual(['extensions', 'texture']);
    expect(row(result, 'extensions')).toMatchObject({
      detail: 'requires KHR_texture_basisu',
      hint: expect.stringMatching(/no KTX2 decoder/),
    });
    expect(row(result, 'texture')).toMatchObject({
      detail: '64x64 KTX2: not WebP',
      hint: expect.stringMatching(/no KTX2 decoder/),
    });
  });

  it('reports the size of a file over 2 MB', async () => {
    const result = await check({ imagePadding: 2_100_000 });
    expect(row(result, 'file').detail).toMatch(/^2\.1\d MB, over 2\.00 MB$/);
  });

  it('fails Draco and required extensions the game cannot load', async () => {
    const glb = await buildAvatar();
    const draco = await checkAvatar(
      patchJson(glb, (json) => {
        json.extensionsUsed = [...(json.extensionsUsed ?? []), 'KHR_draco_mesh_compression'];
        json.extensionsRequired = [
          ...(json.extensionsRequired ?? []),
          'KHR_draco_mesh_compression',
        ];
      }),
    );
    expect(draco.ok).toBe(false);
    expect(row(draco, 'file').status).toBe('pass');
    expect(row(draco, 'extensions')).toMatchObject({
      status: 'fail',
      detail: 'uses Draco compression',
    });
    expect(row(draco, 'extensions').hint).toMatch(/Draco/);
    expect(draco.checks.filter((c) => c.status === 'skip')).toHaveLength(15);

    const unknown = await checkAvatar(
      patchJson(glb, (json) => {
        json.extensionsUsed = [...(json.extensionsUsed ?? []), 'EXT_foo'];
        json.extensionsRequired = [...(json.extensionsRequired ?? []), 'EXT_foo'];
      }),
    );
    expect(row(unknown, 'extensions')).toMatchObject({
      status: 'fail',
      detail: 'requires EXT_foo',
    });
  });

  it('fails files that are not GLB without throwing', async () => {
    const empty = await checkAvatar(new Uint8Array(0));
    expect(row(empty, 'file')).toMatchObject({ status: 'fail', detail: 'the file is empty' });
    expect(failed(empty)).toEqual(['file']);
    const text = await checkAvatar(new TextEncoder().encode('{"asset":{"version":"2.0"}}'));
    expect(row(text, 'file').detail).toBe('not a GLB (no binary glTF header)');
    const cut = await checkAvatar((await buildAvatar()).subarray(0, 100));
    expect(cut.ok).toBe(false);
    expect(row(cut, 'file').status).toBe('fail');
  });
});

describe('sampleAnimationSampler', () => {
  const doc = new Document();
  const sampler = (
    interpolation: string,
    times: number[],
    values: number[],
    type: 'SCALAR' | 'VEC3' | 'VEC4',
  ) =>
    doc
      .createAnimationSampler()
      .setInterpolation(interpolation as 'LINEAR')
      .setInput(doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)))
      .setOutput(doc.createAccessor().setType(type).setArray(new Float32Array(values)));

  it('interpolates LINEAR keys and holds the ends', () => {
    const track = sampler('LINEAR', [0, 2], [0, 0, 0, 2, 4, 6], 'VEC3');
    expect(sampleAnimationSampler(track, 1)).toEqual([1, 2, 3]);
    expect(sampleAnimationSampler(track, -1)).toEqual([0, 0, 0]);
    expect(sampleAnimationSampler(track, 9)).toEqual([2, 4, 6]);
  });

  it('slerps rotations', () => {
    const track = sampler(
      'LINEAR',
      [0, 1],
      [...NO_TURN, ...axisAngle([0, 1, 0], Math.PI / 2)],
      'VEC4',
    );
    const half = sampleAnimationSampler(track, 0.5);
    const expected = axisAngle([0, 1, 0], Math.PI / 4);
    expect(half).toEqual(expected.map((value) => expect.closeTo(value, 5)));
  });

  it('holds STEP keys', () => {
    const track = sampler('STEP', [0, 1], [1, 2, 3, 4, 5, 6], 'VEC3');
    expect(sampleAnimationSampler(track, 0.9)).toEqual([1, 2, 3]);
    expect(sampleAnimationSampler(track, 1)).toEqual([4, 5, 6]);
  });

  it('follows CUBICSPLINE tangents', () => {
    // Keys 0 and 1, out-tangent 2 on the first key, in-tangent 0 on the second.
    const track = sampler('CUBICSPLINE', [0, 1], [0, 0, 2, 0, 1, 0], 'SCALAR');
    expect(sampleAnimationSampler(track, 0.5)?.[0]).toBeCloseTo(0.75, 6);
    expect(sampleAnimationSampler(track, 1)).toEqual([1]);
  });

  it('returns null without keys', () => {
    expect(sampleAnimationSampler(doc.createAnimationSampler(), 0)).toBeNull();
  });
});

describe('sniffImage', () => {
  it('reads the format and size from the header', () => {
    expect(sniffImage(webp(64, 32))).toEqual({ format: 'WebP', width: 64, height: 32 });
    expect(sniffImage(webp(1024, 1024))).toEqual({ format: 'WebP', width: 1024, height: 1024 });
    expect(sniffImage(webpLossy(300, 200))).toEqual({ format: 'WebP', width: 300, height: 200 });
    expect(sniffImage(webpExtended(4000, 3000))).toEqual({
      format: 'WebP',
      width: 4000,
      height: 3000,
    });
    expect(sniffImage(ktx2(512, 256))).toEqual({ format: 'KTX2', width: 512, height: 256 });
    expect(sniffImage(png(1024, 768))).toEqual({ format: 'PNG', width: 1024, height: 768 });
    expect(sniffImage(jpeg(640, 480))).toEqual({ format: 'JPEG', width: 640, height: 480 });
  });

  it('says unknown for anything else', () => {
    const unknown = { format: 'unknown', width: 0, height: 0 };
    expect(sniffImage(null)).toEqual(unknown);
    expect(sniffImage(new Uint8Array(8))).toEqual(unknown);
    expect(sniffImage(new Uint8Array(64))).toEqual(unknown);
  });
});

describe('formatReport', () => {
  it('prints one row per check, the fixes and a summary', async () => {
    const result = await check({ omitClips: ['reload'] });
    const lines = formatReport(result, 'bad.glb').split('\n');
    expect(lines[0]).toBe('avatar-check: bad.glb');
    expect(lines.find((line) => line.includes(' clips '))).toMatch(
      /^ {2}FAIL {2}clips +All 12 clips +missing reload$/,
    );
    expect(lines).toContain(
      '        fix: Name each Blender action exactly as in the clip list; export with Mode: Actions.',
    );
    expect(lines.filter((line) => line.startsWith('  PASS '))).toHaveLength(16);
    expect(lines.at(-1)).toBe('  FAIL  1 of 17 checks failed');
    expect(
      formatReport(await check(), 'good.glb')
        .split('\n')
        .at(-1),
    ).toBe('  PASS  all 17 checks passed');
  });
});

describe('main', () => {
  let dir = '';
  let good = '';
  let bad = '';

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'avatar-check-'));
    good = join(dir, 'good.glb');
    bad = join(dir, 'bad.glb');
    writeFileSync(good, await buildAvatar());
    writeFileSync(bad, await buildAvatar({ farTriangles: null }));
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function capture() {
    const out = { stdout: '', stderr: '' };
    const io = {
      stdout: { write: (text: string) => (out.stdout += text) },
      stderr: { write: (text: string) => (out.stderr += text) },
    };
    return { out, io };
  }

  it('exits 0 when every file passes and 1 when any fails', async () => {
    const pass = capture();
    expect(await main([good], pass.io)).toBe(0);
    expect(pass.out.stdout).toContain(`avatar-check: ${good}`);
    expect(pass.out.stdout).toContain('  PASS  all 17 checks passed');
    const fail = capture();
    expect(await main([good, bad], fail.io)).toBe(1);
    expect(fail.out.stdout).toContain('  FAIL  1 of 17 checks failed');
  });

  it('exits 2 for bad arguments and 0 for --help', async () => {
    const none = capture();
    expect(await main([], none.io)).toBe(2);
    expect(none.out.stderr).toContain('Usage:');
    const unknown = capture();
    expect(await main(['--bogus', good], unknown.io)).toBe(2);
    expect(unknown.out.stderr).toContain('unknown option --bogus');
    const help = capture();
    expect(await main(['--help'], help.io)).toBe(0);
    expect(help.out.stdout).toContain('Usage:');
  });

  it('prints JSON with --json', async () => {
    const run = capture();
    expect(await main(['--json', good, bad], run.io)).toBe(1);
    const report = JSON.parse(run.out.stdout);
    expect(report.ok).toBe(false);
    expect(report.results.map((r: Result & { file: string }) => [r.file, r.ok])).toEqual([
      [good, true],
      [bad, false],
    ]);
    const far = report.results[1].checks.find((c: Check) => c.id === 'far');
    expect(far).toMatchObject({ status: 'fail', detail: 'no far version' });
  });

  it('fails a file it cannot read', async () => {
    const run = capture();
    expect(await main([join(dir, 'missing.glb')], run.io)).toBe(1);
    expect(run.out.stdout).toContain('cannot read the file: ENOENT');
  });

  it('runs from the command line', () => {
    const script = fileURLToPath(new URL('./avatar-check.mjs', import.meta.url));
    const run = spawnSync(process.execPath, [script, '--json', good], { encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
    expect(JSON.parse(run.stdout).ok).toBe(true);
  });
});
