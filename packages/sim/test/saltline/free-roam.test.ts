/**
 * CPU acceptance tests for Free Roam open-campus living population, 11-step Fly Mode, and
 * weapon-free zero-damage invariants (`V-MODE-035`, `V-MODE-036`, `V-MODE-037`).
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createFlyState,
  createFreeRoamSession,
  DOUBLE_TAP_SPACE_WINDOW_S,
  FLY_BOOST_MULTIPLIER,
  FLY_MAX_ALTITUDE_M,
  FLY_SPEED_STEPS_MPS,
  FREE_ROAM_MODE_CONFIG,
  flySpeedForStep,
  followNavPathInFreeRoam,
  resolveFreeRoamVehicleImpact,
  stepFlyMode,
  stepFreeRoamPlayer,
} from '../../src/saltline/free-roam.ts';
import { Nav } from '../../src/saltline/nav.ts';
import { TICK_DT, TICK_RATE } from '../../src/saltline/types.ts';
import { hypot2 } from '../../src/saltline/vec.ts';
import { createWorld, loadBake, type World } from '../../src/saltline/world.ts';

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..');
const BAKE_PATH = join(
  REPO_ROOT,
  'packages',
  'saltline',
  'public',
  'campus',
  'hifi',
  'collision.bin.gz',
);
const VIEWPOINTS_PATH = join(
  REPO_ROOT,
  'packages',
  'saltline',
  'src',
  'campus',
  'hifi',
  'viewpoints.json',
);

interface ViewpointEntry {
  readonly label: string;
  readonly x: number;
  readonly z: number;
}

let campusWorld: World;
let campusNav: Nav;
let viewpoints: Record<string, ViewpointEntry>;

beforeAll(() => {
  campusWorld = loadBake(gunzipSync(readFileSync(BAKE_PATH)));
  const bakeNav = campusWorld.level?.nav;
  if (!bakeNav) throw new Error('campus collision bake missing level.nav');
  campusNav = new Nav(bakeNav);
  viewpoints = JSON.parse(readFileSync(VIEWPOINTS_PATH, 'utf8')) as Record<string, ViewpointEntry>;
});

describe('V-MODE-035 · Free Roam open-campus world & living-campus population', () => {
  it('walks a player continuously from Bell Tower -> Stadium Mall -> Armory in one Free Roam session with 0 boundary warnings or deaths', () => {
    const bellTower = viewpoints.belltower;
    const stadiumMall = viewpoints['stadium-mall'];
    const armory = viewpoints.armory;
    if (!bellTower || !stadiumMall || !armory) {
      throw new Error('missing expected campus viewpoints');
    }

    const session = createFreeRoamSession(campusWorld, campusNav, {
      density: 'light',
      seed: 0x35_0001,
    });
    expect(session.config).toEqual(FREE_ROAM_MODE_CONFIG);
    expect(session.scores).toBeNull();
    expect(session.timeLimitS).toBeNull();
    expect(session.combatBotCount).toBe(0);
    expect(session.hostileForceCount).toBe(0);

    const player = session.joinHuman('explorer-1', { x: bellTower.x, z: bellTower.z });
    expect(player.health).toBe(100);

    // Leg 1: Bell Tower -> Stadium Mall
    const leg1 = followNavPathInFreeRoam(
      session,
      'explorer-1',
      stadiumMall.x,
      stadiumMall.z,
      12_000,
    );
    expect(leg1.reached).toBe(true);
    expect(
      hypot2(player.playerState.pos.x - stadiumMall.x, player.playerState.pos.z - stadiumMall.z),
    ).toBeLessThanOrEqual(2.0);

    // Leg 2: Stadium Mall -> Armory (same continuous session!)
    const leg2 = followNavPathInFreeRoam(session, 'explorer-1', armory.x, armory.z, 12_000);
    expect(leg2.reached).toBe(true);
    expect(
      hypot2(player.playerState.pos.x - armory.x, player.playerState.pos.z - armory.z),
    ).toBeLessThanOrEqual(2.0);

    expect(session.stats.boundaryWarnings).toBe(0);
    expect(session.stats.boundaryDeaths).toBe(0);
    expect(player.health).toBe(100);
    expect(player.playerState.alive).toBe(true);

    // Boundary check at extreme edges of campus always reports outside: false
    expect(session.evaluateBoundary(-1500, -1500)).toEqual({
      outside: false,
      countdownS: null,
      killed: false,
    });
  });

  it('runs a 10-minute (36,000-tick) Free Roam session at default density with civilian pedestrians, civilian vehicles, 0 combat bots, and 1..16 human cap', () => {
    const session = createFreeRoamSession(campusWorld, campusNav, {
      density: 'default',
      seed: 0x35_0002,
    });

    // Verify up to 16 humans can join; 17th throws RangeError
    for (let i = 1; i <= 16; i++) {
      session.joinHuman(`human-${i}`, { x: 14 + (i % 4), z: 22 + Math.floor(i / 4) });
    }
    expect(session.humans.size).toBe(16);
    expect(() => session.joinHuman('human-17')).toThrow(RangeError);

    expect(session.countPedestrians()).toBeGreaterThan(0);
    expect(session.countCivilianVehicles()).toBeGreaterThan(0);
    expect(session.combatBotCount).toBe(0);

    const pedestrianKinds = new Set(
      session.civilians.filter((c) => c.kind !== 'civilian-vehicle').map((c) => c.kind),
    );
    expect(pedestrianKinds).toEqual(new Set(['student', 'staff', 'vendor']));

    // Step 10 simulated minutes (36,000 ticks at 60 Hz)
    const TICKS_10_MIN = 10 * 60 * TICK_RATE;
    for (let t = 1; t <= TICKS_10_MIN; t++) {
      session.stepSession(TICK_DT);
      if (t % (60 * TICK_RATE) === 0) {
        expect(session.countPedestrians()).toBeGreaterThan(0);
        expect(session.countCivilianVehicles()).toBeGreaterThan(0);
        expect(session.combatBotCount).toBe(0);
        expect(session.hostileForceCount).toBe(0);
      }
    }

    expect(session.tick).toBe(TICKS_10_MIN);
    for (const civ of session.civilians) {
      expect(civ.health).toBe(100);
    }
  });
});

describe('V-MODE-036 · 11-step Fly Mode controller', () => {
  it('supports all 11 speed steps, Y & double-Space toggle, exact 26 m/s (step 6) & 78 m/s (Ctrl), wall pass-through, 1,500 m ceiling, and ground-landing exit', () => {
    expect(FLY_SPEED_STEPS_MPS).toEqual([3, 5, 8, 12, 18, 26, 38, 55, 80, 120, 180]);
    expect(FLY_SPEED_STEPS_MPS).toHaveLength(11);
    expect(FLY_BOOST_MULTIPLIER).toBe(3);
    expect(FLY_MAX_ALTITUDE_M).toBe(1500);
    expect(DOUBLE_TAP_SPACE_WINDOW_S).toBeCloseTo(0.3, 6);
    expect(flySpeedForStep(6, false)).toBe(26);
    expect(flySpeedForStep(6, true)).toBe(78);

    const groundAt = () => 0;

    // 1. Disallowed in combat modes ('ffa', 'tdm', 'battle-royale')
    const blockedFly = createFlyState(6);
    stepFlyMode(blockedFly, { toggleFlyKey: true }, groundAt, TICK_DT, 'ffa');
    expect(blockedFly.flying).toBe(false);

    // 2. Toggle via Y in Sandbox and Free Roam, plus double-tap Space within 0.30 s
    const fly = createFlyState(6, { x: 0, y: 10, z: 0 });
    expect(fly.step).toBe(6);

    // Double-tap Space within 0.15 s -> enters fly mode
    stepFlyMode(fly, { spaceKey: true }, groundAt, TICK_DT, 'sandbox');
    stepFlyMode(fly, { spaceKey: false }, groundAt, 0.1, 'sandbox');
    stepFlyMode(fly, { spaceKey: true }, groundAt, 0.05, 'sandbox');
    expect(fly.flying).toBe(true);

    // Toggle off with Y, then back on with Y in Free Roam
    stepFlyMode(fly, { toggleFlyKey: true }, groundAt, TICK_DT, 'free-roam');
    expect(fly.flying).toBe(false);
    stepFlyMode(fly, { toggleFlyKey: false }, groundAt, TICK_DT, 'free-roam');
    stepFlyMode(fly, { toggleFlyKey: true }, groundAt, TICK_DT, 'free-roam');
    expect(fly.flying).toBe(true);

    // 3. Measure exact 26.0 m/s forward speed at step 6 over 1.0 s (60 ticks)
    fly.pos = { x: 0, y: 20, z: 0 };
    for (let t = 0; t < TICK_RATE; t++) {
      stepFlyMode(
        fly,
        { moveForward: 1, yaw: 0, ctrlBoost: false },
        groundAt,
        TICK_DT,
        'free-roam',
      );
    }
    expect(hypot2(fly.pos.x, fly.pos.z)).toBeCloseTo(26.0, 5);
    expect(fly.pos.y).toBeCloseTo(20.0, 6); // zero gravity drop

    // 4. Measure exact 78.0 m/s forward speed with Ctrl boost at step 6 over 1.0 s (60 ticks)
    fly.pos = { x: 0, y: 20, z: 0 };
    for (let t = 0; t < TICK_RATE; t++) {
      stepFlyMode(fly, { moveForward: 1, yaw: 0, ctrlBoost: true }, groundAt, TICK_DT, 'free-roam');
    }
    expect(hypot2(fly.pos.x, fly.pos.z)).toBeCloseTo(78.0, 5);

    // 5. Step index clamps across 1..11 (step 11 = 180 m/s; step 1 = 3 m/s)
    stepFlyMode(fly, { stepDelta: 20 }, groundAt, TICK_DT, 'free-roam');
    expect(fly.step).toBe(11);
    expect(flySpeedForStep(fly.step)).toBe(180);

    // Sustained climb at max speed + Ctrl boost (540 m/s) never exceeds 1,500 m
    for (let t = 0; t < 300; t++) {
      stepFlyMode(fly, { moveUp: 1, ctrlBoost: true }, groundAt, TICK_DT, 'free-roam');
      expect(fly.pos.y).toBeLessThanOrEqual(FLY_MAX_ALTITUDE_M);
    }
    expect(fly.pos.y).toBe(1500);

    stepFlyMode(fly, { stepDelta: -20 }, groundAt, TICK_DT, 'free-roam');
    expect(fly.step).toBe(1);
    expect(flySpeedForStep(fly.step)).toBe(3);

    // 6. Flies unobstructed through solid walls in Free Roam session, and exits fly on landing
    const boxWorld = createWorld({
      bounds: { min: { x: -100, y: -20, z: -100 }, max: { x: 100, y: 1600, z: 100 } },
      groundY: 0,
      seaY: -100,
      quayX: 1e6,
    });
    boxWorld.addBox([-10, 0, -2], [10, 20, 2], { surface: 'concrete' });
    const session = createFreeRoamSession(boxWorld, null, { density: 'empty' });
    const p = session.joinHuman('pilot', { x: 0, y: 0, z: 10 });

    stepFreeRoamPlayer(session, 'pilot', { toggleFlyKey: true, moveUp: 1 });
    expect(p.fly.flying).toBe(true);
    for (let t = 0; t < 60; t++) {
      stepFreeRoamPlayer(session, 'pilot', { moveForward: 1, yaw: 0 });
    }
    // Passed straight through the z in [-2, 2] solid wall
    expect(p.playerState.pos.z).toBeLessThan(-10);

    // Descend onto ground -> exits fly mode cleanly at y = 0
    for (let t = 0; t < 30; t++) {
      stepFreeRoamPlayer(session, 'pilot', { moveUp: -1 });
      if (!p.fly.flying) break;
    }
    expect(p.fly.flying).toBe(false);
    expect(p.playerState.pos.y).toBeCloseTo(0, 5);
    expect(p.playerState.onGround).toBe(true);
  });
});

describe('V-MODE-037 · Free Roam weapon-free & zero-damage invariants', () => {
  it('spawns weapon-free, ignores 60 s of fire/aim/reload/melee/throw inputs, and deals 0 damage on a 50 m fall, out-of-world rescue, and 20 m/s vehicle impact', () => {
    const world = createWorld({
      bounds: { min: { x: -120, y: -40, z: -120 }, max: { x: 120, y: 200, z: 120 } },
      groundY: 0,
      seaY: -100,
      quayX: 1e6,
    });
    const session = createFreeRoamSession(world, null, { density: 'light', seed: 0x37_0001 });
    const player = session.joinHuman('peaceful', { x: 0, y: 0, z: 0 });

    expect(player.equippedWeapon).toBeNull();
    expect(player.weaponSlots).toHaveLength(0);
    expect(player.weaponMenuAvailable).toBe(false);
    expect(player.loadoutAvailable).toBe(false);
    expect(player.godModeToggleNeeded).toBe(false);
    expect(session.ammoBoxCount).toBe(0);
    expect(session.weaponPickupCount).toBe(0);

    // 1. Hold fire, aim, reload, melee, and throw continuously for 60 s (3,600 ticks)
    for (let t = 0; t < 60 * TICK_RATE; t++) {
      stepFreeRoamPlayer(session, 'peaceful', {
        fire: true,
        aim: true,
        reload: true,
        melee: true,
        throw: true,
        moveForward: 0.5,
      });
    }
    expect(session.stats.shotsFired).toBe(0);
    expect(session.stats.meleeSwings).toBe(0);
    expect(session.stats.throwsTriggered).toBe(0);
    expect(session.stats.damageEvents).toBe(0);
    expect(player.health).toBe(100);

    // 2. Drop player from 50 m height onto ground: lands cleanly at 100 full health
    player.playerState.pos.x = 0;
    player.playerState.pos.y = 50;
    player.playerState.pos.z = 0;
    player.playerState.vel.x = 0;
    player.playerState.vel.y = 0;
    player.playerState.vel.z = 0;
    player.playerState.onGround = false;

    for (let t = 0; t < 4 * TICK_RATE; t++) {
      stepFreeRoamPlayer(session, 'peaceful', {});
      if (player.playerState.onGround) break;
    }
    expect(player.playerState.onGround).toBe(true);
    expect(player.playerState.pos.y).toBeCloseTo(0, 5);
    expect(player.health).toBe(100);
    expect(player.playerState.health).toBe(100);
    expect(session.stats.damageEvents).toBe(0);

    // 3. Out-of-world rescue (teleported 10 m underground) returns to walkable ground at 100 HP
    player.playerState.pos.y = -10;
    stepFreeRoamPlayer(session, 'peaceful', {});
    expect(session.stats.rescuesTriggered).toBe(1);
    expect(player.playerState.pos.y).toBeCloseTo(0, 5);
    expect(player.health).toBe(100);
    expect(player.playerState.health).toBe(100);

    // 4. Vehicle hitting a civilian and the player at 20 m/s leaves both at 100 full health and 0 destruction
    const civHit = resolveFreeRoamVehicleImpact(session, {
      speedMps: 20,
      vehicleDirX: 1,
      vehicleDirZ: 0,
      civilianIndex: 0,
    });
    expect(civHit.appliedDamage).toBe(0);
    expect(civHit.destructionTriggered).toBe(false);
    expect(civHit.targetHealthAfter).toBe(100);
    expect(session.civilians[0]?.health).toBe(100);

    const playerHit = resolveFreeRoamVehicleImpact(session, {
      speedMps: 20,
      vehicleDirX: 0,
      vehicleDirZ: 1,
      playerId: 'peaceful',
    });
    expect(playerHit.appliedDamage).toBe(0);
    expect(playerHit.destructionTriggered).toBe(false);
    expect(playerHit.targetHealthAfter).toBe(100);
    expect(player.health).toBe(100);
    expect(session.stats.destructionEvents).toBe(0);
  });
});
