/**
 * The server's player hit volumes (sim `hitbox.ts`) must match what the game draws (the online
 * puppets, net/puppets.js) and what its single-player bots are hit with (`enemies.js` `_raycast`,
 * exported as `BOT_HIT_VOLUMES`).
 */
import { DEFAULT_MOVE_TUNING } from '@folktown/sim/saltline';
import { MeshBasicMaterial, MeshStandardMaterial, type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  BODY_BOTTOM,
  BODY_LEAN,
  BODY_RADIUS,
  BODY_TOP,
  CROUCH_EYE,
  HEAD_RADIUS,
  STAND_EYE,
} from '../../../sim/src/saltline/hitbox.ts';
// @ts-expect-error: the game files are untyped JavaScript
import { zi } from '../../src/game/common.js';
// @ts-expect-error: the game files are untyped JavaScript
import { BOT_HIT_VOLUMES, buildBotRig } from '../../src/game/enemies.js';
// @ts-expect-error: plain JS module without types.
import { createPuppetFactory } from '../../src/net/puppets.js';

interface RigBone {
  name: string;
  parent: number;
  local: [number, number, number];
}

/** Height of a bone above the feet in the rig's rest pose. */
function restHeight(bones: RigBone[], name: string): number {
  let i = bones.findIndex((b) => b.name === name);
  let y = 0;
  while (i >= 0) {
    const b = bones[i] as RigBone;
    y += b.local[1];
    i = b.parent;
  }
  return y;
}

describe('hit volumes', () => {
  it('match the bot rig numbers', () => {
    expect(BOT_HIT_VOLUMES.headRadius).toBe(HEAD_RADIUS);
    expect(BOT_HIT_VOLUMES.bodyRadius).toBe(BODY_RADIUS);
    expect(BOT_HIT_VOLUMES.bodyBottom).toBe(BODY_BOTTOM);
    expect(BOT_HIT_VOLUMES.bodyTop).toBe(BODY_TOP);
    expect(BOT_HIT_VOLUMES.bodyLean).toBe(BODY_LEAN);
  });

  it('put the head sphere on the rig head and the eye heights the game uses', () => {
    const def = buildBotRig();
    expect(restHeight(def.bones, BOT_HIT_VOLUMES.headBone)).toBeCloseTo(STAND_EYE, 3);
    expect(zi.eye).toBe(STAND_EYE);
    expect(zi.crouchEye).toBe(CROUCH_EYE);
  });
});

describe('online puppets', () => {
  const G = {
    mats: { get: () => new MeshStandardMaterial(), emissive: () => new MeshBasicMaterial() },
  };
  const at = { x: 12, y: 3, z: -7, yaw: 0.7, pitch: 0, ads: false, weapon: 0, alive: true };
  const v = new Vector3();

  function settle(puppet: Puppet, crouch: boolean): void {
    for (let i = 0; i < 180; i++) puppet.setPose({ ...at, crouch }, 1 / 60, true);
    puppet.root.updateMatrixWorld(true);
  }

  function boneAt(puppet: Puppet, name: string): Vector3 {
    return v.setFromMatrixPosition(puppet.rig.bones[name].matrixWorld);
  }

  it('draw the head where the server tests it, standing and crouched', () => {
    const factory = createPuppetFactory(G);
    const puppet = factory.create({ tint: 0xcfb991 });
    for (const [crouch, eye] of [
      [false, STAND_EYE],
      [true, CROUCH_EYE],
    ] as const) {
      settle(puppet, crouch);
      const head = boneAt(puppet, 'headC');
      expect(head.y - at.y).toBeCloseTo(eye, 1);
      expect(Math.abs(head.y - at.y - eye)).toBeLessThan(0.03);
      expect(Math.hypot(head.x - at.x, head.z - at.z)).toBeLessThan(0.03);
      for (const foot of ['footL', 'footR']) {
        expect(Math.abs(boneAt(puppet, foot).y - at.y - 0.09)).toBeLessThan(0.02);
      }
    }
    expect(factory.count).toBe(1);
    puppet.dispose();
    expect(factory.count).toBe(0);
    factory.dispose();
  });

  it("follow the room's eye heights, with the feet still down", () => {
    const factory = createPuppetFactory(G);
    const puppet = factory.create();
    const move = { ...DEFAULT_MOVE_TUNING, standEye: 1.6, crouchEye: 1.1 };
    factory.setMoveTuning(move);
    for (const [crouch, eye] of [
      [false, move.standEye],
      [true, move.crouchEye],
    ] as const) {
      settle(puppet, crouch);
      expect(Math.abs(boneAt(puppet, 'headC').y - at.y - eye)).toBeLessThan(0.03);
      expect(puppet.headPos.y - at.y).toBeCloseTo(eye + 0.32, 5);
      for (const foot of ['footL', 'footR']) {
        expect(Math.abs(boneAt(puppet, foot).y - at.y - 0.09)).toBeLessThan(0.02);
      }
    }
    factory.setMoveTuning(null);
    settle(puppet, false);
    expect(Math.abs(boneAt(puppet, 'headC').y - at.y - STAND_EYE)).toBeLessThan(0.03);
    factory.dispose();
  });

  it('face the player yaw (0 looks toward -z)', () => {
    const factory = createPuppetFactory(G);
    const puppet = factory.create();
    settle(puppet, false);
    const muzzle = puppet.muzzle(new Vector3());
    const ahead = (muzzle.x - at.x) * -Math.sin(at.yaw) + (muzzle.z - at.z) * -Math.cos(at.yaw);
    expect(ahead).toBeGreaterThan(0.4);
    factory.dispose();
  });

  it('fall away from a lethal hit, and stand again back in play', () => {
    let crashes = 0;
    const factory = createPuppetFactory(G, {
      onStep: (_p: unknown, _speed: number, crash: boolean) => {
        if (crash) crashes += 1;
      },
    });
    const puppet = factory.create();
    const down = { ...at, crouch: false, alive: false };
    for (const [from, way] of [
      [at.yaw, -1], // hit from in front: backward
      [at.yaw + Math.PI, 1], // from behind: forward
    ] as const) {
      settle(puppet, false);
      expect(puppet.root.rotation.x).toBe(0);
      puppet.hit(from, true);
      for (let i = 0; i < 120; i++) puppet.setPose(down, 1 / 60, true);
      expect(puppet.root.rotation.x * way).toBeGreaterThan(1.3);
      expect(Math.abs(puppet.root.rotation.z)).toBeGreaterThan(0.05); // and a little sideways
    }
    expect(crashes).toBe(2); // the body hits the ground once each time
    settle(puppet, false);
    expect(Math.abs(puppet.root.rotation.x) + Math.abs(puppet.root.rotation.z)).toBe(0);
    factory.dispose();
  });
});

interface Puppet {
  root: Object3D;
  headPos: Vector3;
  rig: { bones: Record<string, Object3D> };
  setPose(state: object, dt: number, full: boolean): void;
  hit(fromYaw: number, lethal?: boolean): void;
  muzzle(out: Vector3): Vector3;
  dispose(): void;
}
