/**
 * Remote players and avatars, in Node with fake game services: puppets follow the interpolated
 * views, leave with the roster, take team tints, show attacks, thin out their animation with
 * distance, and stay cheap with 15 players.
 */
import {
  Bone,
  BufferGeometry,
  Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Scene,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: plain JS module without types.
import { AVATAR_BONES, AVATAR_CLIPS, checkAvatar, createAvatars } from '../../src/net/avatars.js';
// @ts-expect-error: plain JS module without types.
import { createRemotePlayers, TEAM_TINTS } from '../../src/net/remote-players.js';

interface View {
  slot: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouch: boolean;
  ads: boolean;
  weapon: number;
  inPlay: boolean;
  attacks: number;
  reloading: boolean;
  protection: boolean;
  visible: boolean;
  snapped: boolean;
  extrapolating: boolean;
}

function fakeGame() {
  const calls: [string, ...unknown[]][] = [];
  const camera = new PerspectiveCamera(74, 16 / 9, 0.05, 2000);
  camera.position.set(0, 1.7, 0);
  camera.updateMatrixWorld(true);
  const G = {
    scene: new Scene(),
    camera,
    mats: { get: () => new MeshStandardMaterial(), emissive: () => new MeshBasicMaterial() },
    physics: { raycast: () => null },
    fx: {
      muzzleFlash: (...a: unknown[]) => calls.push(['muzzleFlash', ...a]),
      tracer: (...a: unknown[]) => calls.push(['tracer', ...a]),
    },
    events: { emit: (...a: unknown[]) => calls.push(['emit', ...a]) },
  };
  return { G, calls };
}

function views(n: number, radius = 10): View[] {
  return Array.from({ length: 16 }, (_, slot) => ({
    slot,
    x: Math.cos(slot) * radius,
    y: 0,
    z: -Math.abs(Math.sin(slot)) * radius - 3,
    yaw: 0,
    pitch: 0,
    crouch: false,
    ads: false,
    weapon: 0,
    inPlay: true,
    attacks: 0,
    reloading: false,
    protection: false,
    visible: slot >= 1 && slot <= n,
    snapped: false,
    extrapolating: false,
  }));
}

const roster = (n: number, team: (id: number) => number | null = () => null) =>
  Array.from({ length: n + 1 }, (_, id) => ({ id, name: `P${id}`, team: team(id) }));

/** Avatars whose head sits `eye` m above the posed feet. */
function headAvatars(eye = 1.68) {
  return {
    generation: 0,
    create() {
      const root = new Object3D();
      const headPos = new Vector3();
      return {
        root,
        headPos,
        has: true,
        setPose(s: View) {
          root.position.set(s.x, s.y, s.z);
          headPos.set(s.x, s.y + eye, s.z);
        },
        kick() {},
        hit() {},
        muzzle: (o: Vector3) => o.copy(root.position),
        setTint() {},
        dispose() {},
      };
    },
    dispose() {},
  };
}

interface FakeElement {
  id: string;
  style: Record<string, string>;
  textContent: string;
  children: FakeElement[];
  appendChild(c: FakeElement): FakeElement;
  remove(): void;
}

/** Just enough DOM for the nameplates. */
function fakeDocument() {
  const element = (): FakeElement => {
    const e: FakeElement = {
      id: '',
      style: {},
      textContent: '',
      children: [],
      appendChild(c) {
        e.children.push(c);
        return c;
      },
      remove() {},
    };
    return e;
  };
  return { body: element(), createElement: element };
}

describe('remote players', () => {
  it('draw one puppet per visible seated player, never our own slot', () => {
    const { G } = fakeGame();
    const rp = createRemotePlayers(G, { document: null });
    rp.setSelf(0);
    rp.setRoster(roster(15));
    const vs = views(15);
    vs[0].visible = true; // our own slot: ignored
    rp.update(1 / 60, vs);
    expect(rp.count).toBe(15);
    expect(rp.group.children.length).toBe(15);
    expect(rp.puppet(0)).toBeNull();
    const p3 = rp.puppet(3);
    expect(p3.root.position.x).toBeCloseTo(vs[3].x);
    expect(p3.root.position.z).toBeCloseTo(vs[3].z);
    rp.dispose();
    expect(G.scene.children).toHaveLength(0);
  });

  it('drop the puppet of a player who leaves', () => {
    const { G } = fakeGame();
    const rp = createRemotePlayers(G, { document: null });
    rp.setSelf(0);
    rp.setRoster(roster(4));
    rp.update(1 / 60, views(4));
    expect(rp.group.children.length).toBe(4);
    rp.setRoster(roster(4).filter((e) => e.id !== 2));
    expect(rp.puppet(2)).toBeNull();
    expect(rp.group.children.length).toBe(3);
    rp.dispose();
  });

  it('tint teams and leave FFA players plain', () => {
    const { G } = fakeGame();
    const tints: unknown[] = [];
    const avatars = {
      generation: 0,
      create({ tint }: { tint: number | null }) {
        tints.push(tint);
        return {
          root: new Object3D(),
          headPos: { x: 0, y: 0, z: 0 },
          has: true,
          setPose() {},
          kick() {},
          hit() {},
          muzzle: (o: unknown) => o,
          setTint: (t: number | null) => tints.push(['set', t]),
          dispose() {},
        };
      },
      dispose() {},
    };
    const rp = createRemotePlayers(G, { document: null, avatars });
    rp.setSelf(0);
    rp.setRoster(roster(2, (id) => id % 2));
    rp.update(1 / 60, views(2));
    expect(tints).toEqual([TEAM_TINTS[1], TEAM_TINTS[0]]);
    rp.setRoster(roster(2));
    expect(tints.slice(2)).toEqual([
      ['set', null],
      ['set', null],
    ]);
    rp.dispose();
  });

  it('show attacks with a flash, a tracer and a sound', () => {
    const { G, calls } = fakeGame();
    const rp = createRemotePlayers(G, { document: null });
    rp.setSelf(0);
    rp.setRoster(roster(1));
    const vs = views(1);
    rp.update(1 / 60, vs);
    vs[1].attacks = 1;
    rp.update(1 / 60, vs);
    expect(calls.filter((c) => c[0] === 'muzzleFlash')).toHaveLength(1);
    expect(calls.filter((c) => c[0] === 'tracer')).toHaveLength(1);
    expect(calls.filter((c) => c[0] === 'emit' && c[1] === 'enemy:fire')).toHaveLength(1);
    rp.dispose();
  });

  it('trace attacks from the room tuning eye heights', () => {
    const { G, calls } = fakeGame();
    const rp = createRemotePlayers(G, { document: null, avatars: headAvatars() });
    rp.setSelf(0);
    rp.setRoster(roster(1));
    const vs = views(1);
    const traceY = (crouch: boolean) => {
      vs[1].crouch = crouch;
      vs[1].attacks = 1;
      rp.update(1 / 60, vs);
      const tracers = calls.filter((c) => c[0] === 'tracer');
      return (tracers[tracers.length - 1]?.[2] as Vector3 | undefined)?.y;
    };
    expect(traceY(false)).toBeCloseTo(1.68);
    expect(traceY(true)).toBeCloseTo(1.05);
    rp.setTuning({ move: { standEye: 1.5, crouchEye: 0.9 } });
    expect(traceY(false)).toBeCloseTo(1.5);
    expect(traceY(true)).toBeCloseTo(0.9);
    rp.setTuning(null);
    expect(traceY(false)).toBeCloseTo(1.68);
    rp.dispose();
  });

  it('place a nameplate over the head when it first shows and after it hides', () => {
    const { G } = fakeGame();
    const doc = fakeDocument();
    const g = globalThis as { innerWidth?: number; innerHeight?: number };
    const size = { innerWidth: g.innerWidth, innerHeight: g.innerHeight };
    Object.assign(g, { innerWidth: 1280, innerHeight: 720 });
    try {
      const rp = createRemotePlayers(G, { document: doc, avatars: headAvatars() });
      rp.setSelf(0);
      rp.setRoster([
        { id: 0, name: 'Me', team: null },
        { id: 1, name: 'Alpha', team: null },
      ]);
      const vs = views(1);
      vs[1].x = 0;
      vs[1].z = -8;
      rp.update(1 / 60, vs);
      const plate = doc.body.children[0]?.children[0] as FakeElement;
      expect(plate.textContent).toBe('Alpha');
      expect(plate.style.display).toBe('block');
      // The head is straight ahead of the camera, a little below its height.
      const at = /^translate3d\(([\d.]+)px,([\d.]+)px,0\)/.exec(plate.style.transform ?? '');
      expect(Number(at?.[1])).toBeCloseTo(640, 0);
      expect(Number(at?.[2])).toBeGreaterThan(360);
      expect(Number(at?.[2])).toBeLessThan(380);

      rp.setPlatesVisible(false);
      rp.update(1 / 60, vs);
      expect(plate.style.display).toBe('none');
      plate.style.transform = '';
      rp.setPlatesVisible(true);
      rp.update(1 / 60, vs);
      expect(plate.style.display).toBe('block');
      expect(plate.style.transform).toMatch(/^translate3d\(640\.0px,/);

      // Opponents' plates need a clear line of sight.
      G.physics.raycast = () => ({ dist: 2 }) as never;
      for (let i = 0; i < 16; i++) rp.update(1 / 60, vs);
      expect(plate.style.display).toBe('none');
      rp.dispose();
    } finally {
      Object.assign(g, size);
    }
  });

  it('pose distant players less often', () => {
    const { G } = fakeGame();
    const full: Record<number, number> = {};
    const avatars = {
      generation: 0,
      create() {
        const root = new Object3D();
        return {
          root,
          headPos: root.position,
          has: true,
          setPose(s: View, _k: number, f: boolean) {
            root.position.set(s.x, s.y, s.z);
            if (f) full[Math.round(-s.z)] = (full[Math.round(-s.z)] ?? 0) + 1;
          },
          kick() {},
          hit() {},
          muzzle: (o: unknown) => o,
          setTint() {},
          dispose() {},
        };
      },
      dispose() {},
    };
    const rp = createRemotePlayers(G, { document: null, avatars });
    rp.setSelf(0);
    rp.setRoster(roster(3));
    const vs = views(3);
    for (const [slot, z] of [
      [1, -10],
      [2, -40],
      [3, -100],
    ]) {
      vs[slot].x = 0;
      vs[slot].z = z;
    }
    for (let i = 0; i < 120; i++) rp.update(1 / 60, vs);
    expect(full[10]).toBe(120);
    expect(full[40]).toBe(60);
    expect(full[100]).toBe(30);
    rp.dispose();
  });

  it('cost well under the frame budget with 15 players walking', () => {
    const { G, calls } = fakeGame();
    const rp = createRemotePlayers(G, { document: null });
    rp.setSelf(0);
    rp.setRoster(roster(15));
    const vs = views(15, 20);
    const frames = 600;
    const t0 = performance.now();
    for (let f = 0; f < frames; f++) {
      const t = f / 60;
      for (let s = 1; s <= 15; s++) {
        const a = s + t * 0.25;
        vs[s].x = Math.cos(a) * (8 + s * 3);
        vs[s].z = Math.sin(a) * (8 + s * 3);
        vs[s].yaw = -a;
        vs[s].crouch = s % 5 === 0;
      }
      rp.update(1 / 60, vs);
    }
    const perFrame = (performance.now() - t0) / frames;
    console.log(`remote players: ${perFrame.toFixed(3)} ms/frame (15 players, Node)`);
    expect(perFrame).toBeLessThan(2);
    expect(calls.filter((c) => c[0] === 'emit' && c[1] === 'enemy:step').length).toBeGreaterThan(0);
    rp.dispose();
  });
});

describe('avatars', () => {
  it('fall back to the built-in figure without a file', async () => {
    const { G } = fakeGame();
    const av = createAvatars(G);
    await av.ready;
    expect(av.usingFile).toBe(false);
    const p = av.create({ tint: TEAM_TINTS[0] });
    for (const k of ['setPose', 'kick', 'hit', 'muzzle', 'setTint', 'dispose']) {
      expect(typeof p[k]).toBe('function');
    }
    expect(av.count).toBe(1);
    p.dispose();
    expect(av.count).toBe(0);
    av.dispose();
  });

  it('check the contract rules the game relies on', () => {
    const scene = new Group();
    const bones = AVATAR_BONES.map((name: string) => Object.assign(new Bone(), { name }));
    for (let i = 1; i < bones.length; i++) bones[0].add(bones[i]);
    const tint = Object.assign(new MeshStandardMaterial(), { name: 'tint' });
    const mesh = new SkinnedMesh(new BufferGeometry(), [new MeshStandardMaterial(), tint]);
    mesh.bind(new Skeleton(bones));
    scene.add(bones[0], mesh);
    const head = Object.assign(new Object3D(), { name: 'head' });
    const hand = Object.assign(new Object3D(), { name: 'hand_r' });
    bones[3].add(head);
    bones[9].add(hand);
    const animations = AVATAR_CLIPS.map((name: string) => ({ name }));
    expect(checkAvatar({ scene, animations })).toEqual([]);

    tint.name = 'tint.001';
    hand.name = 'hand';
    expect(checkAvatar({ scene, animations: animations.slice(1) })).toEqual([
      'socket hand_r found 0 times (needs 1)',
      'no material called tint',
      'missing clips: idle',
    ]);
  });

  it('read loader-sanitised Mixamo names and far meshes grouped under a *_far node', () => {
    const scene = new Group();
    // GLTFLoader turns `mixamorig:Hips` into `mixamorigHips`.
    const bones = AVATAR_BONES.map((name: string) =>
      Object.assign(new Bone(), { name: `mixamorig${name}` }),
    );
    for (let i = 1; i < bones.length; i++) bones[0].add(bones[i]);
    const tint = Object.assign(new MeshStandardMaterial(), { name: 'tint' });
    const skeleton = new Skeleton(bones);
    const near = new SkinnedMesh(new BufferGeometry(), tint);
    near.bind(skeleton);
    // A far version with two primitives loads as a Group of meshes named after the glTF mesh.
    const farGroup = Object.assign(new Group(), { name: 'Body_far' });
    farGroup.userData.name = 'Body_far';
    for (const name of ['Body001_1', 'Body001_2']) {
      const m = Object.assign(new SkinnedMesh(new BufferGeometry(), tint), { name });
      m.bind(skeleton);
      farGroup.add(m);
    }
    scene.add(bones[0], near, farGroup);
    bones[3].add(Object.assign(new Object3D(), { name: 'head' }));
    bones[9].add(Object.assign(new Object3D(), { name: 'hand_r' }));
    const animations = AVATAR_CLIPS.map((name: string) => ({ name }));
    expect(checkAvatar({ scene, animations })).toEqual([]);

    // Only far meshes: no near skinned mesh left. And an inherited key is not a socket.
    near.removeFromParent();
    scene.add(Object.assign(new Object3D(), { name: 'constructor' }));
    expect(checkAvatar({ scene, animations })).toEqual(['no skinned mesh']);
  });
});
