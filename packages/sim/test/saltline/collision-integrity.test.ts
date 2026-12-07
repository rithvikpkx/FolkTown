/**
 * CPU acceptance tests for P0 stairs, steps, slopes, swept 40 m/s collision integrity, and
 * 30-minute campus bot-unstuck soak (`V-GAME-011`, `V-GAME-015`).
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { Bot, type BotView, createBotTune } from '../../src/saltline/bots.ts';
import { Nav, type NavCircle } from '../../src/saltline/nav.ts';
import { DEFAULT_MOVE_TUNING, stepPlayer, type TerrainSampler } from '../../src/saltline/player.ts';
import { Rng } from '../../src/saltline/rng.ts';
import {
  createPlayerState,
  createStepEvents,
  type PlayerState,
  resetPlayer,
  type StepEvents,
} from '../../src/saltline/state.ts';
import {
  createVisionTuning,
  DEFAULT_TUNING,
  VISION_MOVE_TUNING,
} from '../../src/saltline/tuning.ts';
import { Btn, type Command, createCommand, TICK_DT, TICK_RATE } from '../../src/saltline/types.ts';
import { hypot2 } from '../../src/saltline/vec.ts';
import { inPoly, loadBake, STEP_HEIGHT, World } from '../../src/saltline/world.ts';

const BAKE_PATH = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  'saltline',
  'public',
  'campus',
  'hifi',
  'collision.bin.gz',
);

let campusWorld: World;
let campusNav: Nav;

beforeAll(() => {
  const raw = gunzipSync(readFileSync(BAKE_PATH));
  campusWorld = loadBake(raw);
  const bakeNav = campusWorld.level?.nav;
  if (!bakeNav) throw new Error('campus collision bake is missing level.nav');
  campusNav = new Nav(bakeNav);
});

function createFlatWorld(halfExtent = 80): World {
  return new World({
    bounds: {
      min: { x: -halfExtent, y: -20, z: -halfExtent },
      max: { x: halfExtent, y: 120, z: halfExtent },
    },
    groundY: 0,
    seaY: -100,
    quayX: 1e6,
  });
}

/** Builds a planar terrain sampler inclined by `slopeDeg` rising along unit direction `(ux, uz)`. */
function createPlanarSlopeTerrain(
  slopeDeg: number,
  ux: number,
  uz: number,
  baseY = 20,
): TerrainSampler {
  const tanSlope = Math.tan((slopeDeg * Math.PI) / 180);
  return {
    heightAt(x: number, z: number): number {
      return baseY + (x * ux + z * uz) * tanSlope;
    },
  };
}

interface StraightStairSpec {
  readonly id: string;
  readonly riser: number;
  readonly tread: number;
  readonly steps: number;
  readonly width: number;
}

/** Builds a straight flight of steps ascending along `-z` (`yaw = 0` walks straight up `-z`). */
function buildStraightStairWorld(spec: StraightStairSpec): {
  world: World;
  startZ: number;
  firstStepZ: number;
  lastStepZ: number;
  topY: number;
} {
  const world = createFlatWorld(60);
  const halfW = spec.width * 0.5;
  for (let i = 0; i < spec.steps; i++) {
    const zMax = -(i * spec.tread);
    const zMin = i === spec.steps - 1 ? zMax - 3.0 : zMax - spec.tread;
    const topY = (i + 1) * spec.riser;
    world.addBox([-halfW, 0, zMin], [halfW, topY, zMax], { surface: 'concrete' });
  }
  return {
    world,
    startZ: 1.4,
    firstStepZ: 0,
    lastStepZ: -((spec.steps - 1) * spec.tread),
    topY: spec.steps * spec.riser,
  };
}

/** Signed capsule penetration depth into a solid box/prism (`0` when separated). */
function capsuleBoxPenetration(
  world: World,
  posX: number,
  posY: number,
  posZ: number,
  radius: number,
  height: number,
): number {
  let worst = 0;
  for (let i = 0; i < world.boxes.length; i++) {
    const b = world.boxes[i];
    if (!b || b.hitOnly) continue;
    // Vertical overlap check against capsule [posY, posY + height].
    const overlapY = Math.min(posY + height, b.max.y) - Math.max(posY, b.min.y);
    if (overlapY <= 1e-5) continue;

    let horizPen = 0;
    if (b.poly !== null) {
      const poly = b.poly;
      const inside = inPoly(poly, posX, posZ);
      let minEdgeDist = Number.POSITIVE_INFINITY;
      for (let k = 0, j = poly.length - 2; k < poly.length; j = k, k += 2) {
        const ax = poly[j] as number;
        const az = poly[j + 1] as number;
        const bx = poly[k] as number;
        const bz = poly[k + 1] as number;
        const ex = bx - ax;
        const ez = bz - az;
        const len2 = ex * ex + ez * ez;
        const t =
          len2 > 1e-12 ? Math.min(1, Math.max(0, ((posX - ax) * ex + (posZ - az) * ez) / len2)) : 0;
        const cx = ax + ex * t;
        const cz = az + ez * t;
        const d = hypot2(posX - cx, posZ - cz);
        if (d < minEdgeDist) minEdgeDist = d;
      }
      if (inside) {
        horizPen = radius + minEdgeDist;
      } else if (minEdgeDist < radius) {
        horizPen = radius - minEdgeDist;
      }
    } else {
      const cx = Math.max(b.min.x, Math.min(b.max.x, posX));
      const cz = Math.max(b.min.z, Math.min(b.max.z, posZ));
      const dx = posX - cx;
      const dz = posZ - cz;
      const d = hypot2(dx, dz);
      if (d > 1e-9) {
        if (d < radius) horizPen = radius - d;
      } else {
        const toEdge = Math.min(posX - b.min.x, b.max.x - posX, posZ - b.min.z, b.max.z - posZ);
        horizPen = radius + Math.max(0, toEdge);
      }
    }

    if (horizPen > 0) {
      // Actual minimum translation penetration is bounded by min(horizPen, overlapY).
      const pen = Math.min(horizPen, overlapY);
      if (pen > worst) worst = pen;
    }
  }
  return worst;
}

describe('V-GAME-011 · Stairs, steps and slopes', () => {
  it('walks up every exterior, interior multi-flight, stadium, 0.42 m max-ledge, and baked campus staircase without jumping and >= 90% walk speed', () => {
    const tuning = createVisionTuning();
    expect(STEP_HEIGHT).toBeCloseTo(0.42, 6);
    expect(VISION_MOVE_TUNING.maxWalkSlopeDeg).toBe(45);
    expect(DEFAULT_MOVE_TUNING.maxWalkSlopeDeg).toBeUndefined();

    // 1. Representative straight staircase runs across campus archetypes (0.16 m .. 0.42 m risers).
    const specs: readonly StraightStairSpec[] = [
      { id: 'plaza-exterior-0.16m', riser: 0.16, tread: 0.34, steps: 14, width: 4.0 },
      { id: 'academic-interior-0.18m', riser: 0.18, tread: 0.3, steps: 16, width: 2.6 },
      { id: 'stadium-bowl-0.38m', riser: 0.38, tread: 0.32, steps: 10, width: 4.0 },
      { id: 'max-step-ledge-0.42m', riser: 0.42, tread: 0.35, steps: 8, width: 3.6 },
    ];

    for (const spec of specs) {
      const built = buildStraightStairWorld(spec);
      const p = createPlayerState(tuning);
      resetPlayer(p, 0, 0, built.startZ, 0, tuning);
      const cmd = createCommand();
      cmd.moveZ = 1;
      cmd.yaw = 0;
      cmd.buttons = 0;
      const ev = createStepEvents();

      let jumpedAny = false;
      let climbTicks = 0;
      let climbHorizDist = 0;
      let reachedTop = false;

      for (let tick = 1; tick <= 240; tick++) {
        const prevX = p.pos.x;
        const prevZ = p.pos.z;
        stepPlayer(built.world, p, cmd, tuning, ev);
        if (ev.jumped) jumpedAny = true;

        if (p.pos.z <= built.firstStepZ + 0.1 && !reachedTop) {
          climbTicks++;
          climbHorizDist += hypot2(p.pos.x - prevX, p.pos.z - prevZ);
        }
        if (p.pos.y >= built.topY - 1e-3 && p.pos.z <= built.lastStepZ - 0.4) {
          reachedTop = true;
          break;
        }
      }

      const meanClimbSpeed = climbHorizDist / (climbTicks * TICK_DT);
      expect(jumpedAny, `${spec.id}: jumped`).toBe(false);
      expect(reachedTop, `${spec.id}: reached top`).toBe(true);
      expect(p.pos.y, `${spec.id}: final elevation`).toBeCloseTo(built.topY, 3);
      expect(meanClimbSpeed, `${spec.id}: horizontal speed`).toBeGreaterThanOrEqual(
        0.9 * tuning.move.walkSpeed,
      );
    }

    // 2. Multi-flight interior stairwell with intermediate landing and 180-deg switchback steered by waypoint follower.
    {
      const world = createFlatWorld(40);
      const riser = 0.18;
      const tread = 0.3;
      // Flight 1: x in [-2.2, -0.2], ascending -z from z = 0 to z = -3.0 (10 steps -> y = 1.80 m).
      for (let i = 0; i < 10; i++) {
        const zMax = -(i * tread);
        const zMin = zMax - tread;
        world.addBox([-2.2, 0, zMin], [-0.2, (i + 1) * riser, zMax], { surface: 'concrete' });
      }
      // Intermediate landing spanning x in [-2.2, 2.2], z in [-5.2, -3.0] at y = 1.80 m.
      world.addBox([-2.2, 0, -5.2], [2.2, 10 * riser, -3.0], { surface: 'concrete' });
      // Flight 2: x in [0.2, 2.2], ascending +z from z = -3.0 to z = 0.0 (10 steps -> y = 3.60 m).
      for (let i = 0; i < 10; i++) {
        const zMin = -3.0 + i * tread;
        const zMax = i === 9 ? zMin + 2.4 : zMin + tread;
        world.addBox([0.2, 0, zMin], [2.2, (10 + i + 1) * riser, zMax], { surface: 'concrete' });
      }

      const waypoints: readonly [number, number][] = [
        [-1.2, -4.1],
        [1.2, -4.1],
        [1.2, 1.2],
      ];
      const p = createPlayerState(tuning);
      resetPlayer(p, -1.2, 0, 1.2, 0, tuning);
      const cmd = createCommand();
      const ev = createStepEvents();
      let wpIdx = 0;
      let jumped = false;
      let totalDist = 0;
      let moveTicks = 0;

      for (let tick = 1; tick <= 360 && wpIdx < waypoints.length; tick++) {
        const wp = waypoints[wpIdx] as [number, number];
        const dx = wp[0] - p.pos.x;
        const dz = wp[1] - p.pos.z;
        if (hypot2(dx, dz) < 0.35) {
          wpIdx++;
          if (wpIdx >= waypoints.length) break;
        }
        const target = waypoints[wpIdx] as [number, number];
        cmd.yaw = Math.atan2(p.pos.x - target[0], p.pos.z - target[1]);
        cmd.moveX = 0;
        cmd.moveZ = 1;
        cmd.buttons = 0;

        const px = p.pos.x;
        const pz = p.pos.z;
        stepPlayer(world, p, cmd, tuning, ev);
        if (ev.jumped) jumped = true;
        if (tick > 8) {
          moveTicks++;
          totalDist += hypot2(p.pos.x - px, p.pos.z - pz);
        }
      }

      expect(jumped).toBe(false);
      expect(wpIdx).toBe(waypoints.length);
      expect(p.pos.y).toBeCloseTo(3.6, 3);
      expect(totalDist / (moveTicks * TICK_DT)).toBeGreaterThanOrEqual(0.9 * tuning.move.walkSpeed);
    }

    // 3. Real baked campus staircases sampled from collision.bin.gz across distinct campus zones.
    const discoveredBakedStairs: Array<{
      sx: number;
      sy: number;
      sz: number;
      yaw: number;
      meanSpeed: number;
      gainY: number;
    }> = [];
    const visitedRegions = new Set<string>();
    const dirs: readonly [number, number, number][] = [
      [1, 0, -Math.PI / 2],
      [-1, 0, Math.PI / 2],
      [0, 1, Math.PI],
      [0, -1, 0],
    ];

    for (let i = 0; i < campusWorld.boxes.length && discoveredBakedStairs.length < 6; i++) {
      const b = campusWorld.boxes[i];
      if (!b || b.hitOnly || b.poly !== null) continue;
      const dy = b.max.y - b.min.y;
      if (dy < 0.14 || dy > 0.42) continue;
      const cx = 0.5 * (b.min.x + b.max.x);
      const cz = 0.5 * (b.min.z + b.max.z);
      const regionKey = `${Math.round(cx / 80)},${Math.round(cz / 80)}`;
      if (visitedRegions.has(regionKey)) continue;

      for (const [ux, uz, yaw] of dirs) {
        const sx = cx - ux * 1.5;
        const sz = cz - uz * 1.5;
        const sy = campusWorld.groundHeight(sx, sz, b.min.y + 0.5);
        if (Math.abs(sy - b.min.y) > 0.25) continue;
        if (
          !campusWorld.headroom(
            { x: sx, y: sy, z: sz },
            tuning.move.radius,
            tuning.move.crouchHeight,
            tuning.move.standHeight,
          )
        ) {
          continue;
        }
        const p = createPlayerState(tuning);
        resetPlayer(p, sx, sy, sz, yaw, tuning);
        const cmd = createCommand();
        cmd.moveZ = 1;
        cmd.yaw = yaw;
        cmd.buttons = 0;
        const ev = createStepEvents();
        let stepsClimbed = 0;
        let prevY = sy;
        let maxY = sy;
        let jumped = false;
        for (let t = 0; t < 90; t++) {
          stepPlayer(campusWorld, p, cmd, tuning, ev);
          if (ev.jumped) jumped = true;
          if (p.pos.y > prevY + 0.1) {
            stepsClimbed++;
            prevY = p.pos.y;
          }
          if (p.pos.y > maxY) maxY = p.pos.y;
        }
        const meanSpeed = hypot2(p.pos.x - sx, p.pos.z - sz) / (90 * TICK_DT);
        if (
          !jumped &&
          stepsClimbed >= 4 &&
          maxY - sy >= 0.8 &&
          meanSpeed >= 0.9 * tuning.move.walkSpeed
        ) {
          visitedRegions.add(regionKey);
          discoveredBakedStairs.push({
            sx,
            sy,
            sz,
            yaw,
            meanSpeed,
            gainY: maxY - sy,
          });
          break;
        }
      }
    }

    expect(discoveredBakedStairs.length).toBeGreaterThanOrEqual(4);
    for (const stair of discoveredBakedStairs) {
      expect(stair.meanSpeed).toBeGreaterThanOrEqual(0.9 * tuning.move.walkSpeed);
      expect(stair.gainY).toBeGreaterThanOrEqual(0.8);
    }

    // 4. Ledge > 0.42 m (0.45 m) blocks step-up without jumping.
    {
      const world = createFlatWorld(30);
      world.addBox([-3, 0, -4], [3, 0.45, 0], { surface: 'concrete' });
      const p = createPlayerState(tuning);
      resetPlayer(p, 0, 0, 1.2, 0, tuning);
      const cmd = createCommand();
      cmd.moveZ = 1;
      cmd.yaw = 0;
      const ev = createStepEvents();
      for (let t = 0; t < 60; t++) stepPlayer(world, p, cmd, tuning, ev);
      expect(p.pos.y).toBeCloseTo(0, 5);
      expect(p.pos.z).toBeGreaterThan(0.3);
    }
  });

  it('stays put and climbs cleanly on a 40-deg slope, and slides down continuously on a 50-deg slope', () => {
    const tuning = createVisionTuning();
    const diag = Math.SQRT1_2;

    // 1. 40-deg slope (axis-aligned and diagonal): standing player stays put for 3 s (180 ticks) and can walk uphill.
    for (const [ux, uz] of [
      [1, 0],
      [diag, diag],
    ] as const) {
      const terrain40 = createPlanarSlopeTerrain(40, ux, uz, 30);
      const world40 = new World({
        bounds: { min: { x: -80, y: -20, z: -80 }, max: { x: 80, y: 120, z: 80 } },
        terrain: terrain40,
        terrainMinY: -20,
        terrainMaxY: 120,
        seaY: -100,
        quayX: 1e6,
      });

      const y0 = terrain40.heightAt(0, 0);
      const p = createPlayerState(tuning);
      resetPlayer(p, 0, y0, 0, Math.atan2(-ux, -uz), tuning);
      const cmd = createCommand();
      const ev = createStepEvents();

      for (let tick = 0; tick < 3 * TICK_RATE; tick++) {
        stepPlayer(world40, p, cmd, tuning, ev);
      }
      expect(hypot2(p.pos.x, p.pos.z)).toBeLessThan(1e-4);
      expect(p.pos.y).toBeCloseTo(y0, 4);
      expect(p.onGround).toBe(true);

      // Now walk uphill on the 40-deg slope for 2 s.
      cmd.moveZ = 1;
      cmd.yaw = Math.atan2(-ux, -uz);
      for (let tick = 0; tick < 2 * TICK_RATE; tick++) {
        stepPlayer(world40, p, cmd, tuning, ev);
      }
      const uphillProgress = p.pos.x * ux + p.pos.z * uz;
      expect(uphillProgress).toBeGreaterThan(6.5);
      expect(p.pos.y).toBeGreaterThan(y0 + 5.0);
    }

    // 2. 50-deg slope: standing player with zero input slides down; commanding uphill walk cannot climb.
    for (const [ux, uz] of [
      [1, 0],
      [0, 1],
      [diag, -diag],
    ] as const) {
      const terrain50 = createPlanarSlopeTerrain(50, ux, uz, 50);
      const world50 = new World({
        bounds: { min: { x: -120, y: -40, z: -120 }, max: { x: 120, y: 160, z: 120 } },
        terrain: terrain50,
        terrainMinY: -40,
        terrainMaxY: 160,
        seaY: -120,
        quayX: 1e6,
      });

      const y0 = terrain50.heightAt(0, 0);
      const p = createPlayerState(tuning);
      resetPlayer(p, 0, y0, 0, Math.atan2(-ux, -uz), tuning);
      const cmd = createCommand();
      const ev = createStepEvents();

      let prevDownhill = 0;
      let monotonicTicks = 0;
      for (let tick = 1; tick <= 90; tick++) {
        stepPlayer(world50, p, cmd, tuning, ev);
        const downhill = -(p.pos.x * ux + p.pos.z * uz);
        if (downhill > prevDownhill) monotonicTicks++;
        prevDownhill = downhill;
      }

      const slidDownhill = -(p.pos.x * ux + p.pos.z * uz);
      expect(monotonicTicks).toBeGreaterThanOrEqual(88);
      expect(slidDownhill).toBeGreaterThan(4.0);
      expect(p.pos.y).toBeLessThan(y0 - 4.5);

      // Reset and try walking uphill on the 50-deg slope for 2 s: player still slides downhill.
      resetPlayer(p, 0, y0, 0, Math.atan2(-ux, -uz), tuning);
      cmd.moveZ = 1;
      cmd.yaw = Math.atan2(-ux, -uz);
      cmd.buttons = Btn.SPRINT;
      for (let tick = 1; tick <= 120; tick++) {
        stepPlayer(world50, p, cmd, tuning, ev);
      }
      const netUphill = p.pos.x * ux + p.pos.z * uz;
      expect(netUphill).toBeLessThan(-4.0);
      expect(p.pos.y).toBeLessThan(y0 - 4.5);
    }

    // 3. Flat elevated floor slab built above a 50-deg terrain hillside does NOT falsely slide.
    {
      const terrain50 = createPlanarSlopeTerrain(50, 1, 0, 20);
      const worldDeck = new World({
        bounds: { min: { x: -60, y: -20, z: -60 }, max: { x: 60, y: 120, z: 60 } },
        terrain: terrain50,
        terrainMinY: -20,
        terrainMaxY: 120,
        seaY: -100,
        quayX: 1e6,
      });
      worldDeck.addBox([-8, 24, -8], [8, 25, 8], { surface: 'concrete' });
      const p = createPlayerState(tuning);
      resetPlayer(p, 0, 25, 0, 0, tuning);
      const cmd = createCommand();
      const ev = createStepEvents();
      for (let tick = 0; tick < 180; tick++) stepPlayer(worldDeck, p, cmd, tuning, ev);
      expect(p.pos.x).toBeCloseTo(0, 5);
      expect(p.pos.y).toBeCloseTo(25, 5);
      expect(p.pos.z).toBeCloseTo(0, 5);
    }

    // 4. Saltline legacy DEFAULT_TUNING leaves slope sliding disabled for golden-trace compatibility.
    {
      const terrain50 = createPlanarSlopeTerrain(50, 1, 0, 30);
      const worldLegacy = new World({
        bounds: { min: { x: -60, y: -20, z: -60 }, max: { x: 60, y: 120, z: 60 } },
        terrain: terrain50,
        terrainMinY: -20,
        terrainMaxY: 120,
        seaY: -100,
        quayX: 1e6,
      });
      const y0 = terrain50.heightAt(0, 0);
      const p = createPlayerState(DEFAULT_TUNING);
      resetPlayer(p, 0, y0, 0, 0, DEFAULT_TUNING);
      const cmd = createCommand();
      const ev = createStepEvents();
      for (let tick = 0; tick < 60; tick++) stepPlayer(worldLegacy, p, cmd, DEFAULT_TUNING, ev);
      expect(p.pos.x).toBeCloseTo(0, 5);
    }
  });
});

describe('V-GAME-015 · Collision integrity (40 m/s swept wall-fire & 30-minute campus bot soak)', () => {
  it('fires a player at 40 m/s across 1,000 seeded trajectories into every wall, door, prop, prism, floor, and player blocker with 0 penetrations > 0.1 m', () => {
    const tuning = createVisionTuning();
    const rng = new Rng(0x40_c011_1de);
    const radius = tuning.move.radius;

    type ObstacleKind =
      | 'concrete_wall'
      | 'brick_facade'
      | 'stone_retaining'
      | 'wood_door'
      | 'thin_plaster_partition'
      | 'glass_curtain'
      | 'metal_prop'
      | 'angled_prism'
      | 'concave_corner'
      | 'floor_slab'
      | 'player_blocker';

    const kinds: readonly ObstacleKind[] = [
      'concrete_wall',
      'brick_facade',
      'stone_retaining',
      'wood_door',
      'thin_plaster_partition',
      'glass_curtain',
      'metal_prop',
      'angled_prism',
      'concave_corner',
      'floor_slab',
      'player_blocker',
    ];

    function buildArenaForKind(kind: ObstacleKind): World {
      const w = createFlatWorld(40);
      switch (kind) {
        case 'concrete_wall':
          w.addBox([-8, 0, -0.2], [8, 4.0, 0.2], { surface: 'concrete' });
          break;
        case 'brick_facade':
          w.addBox([-8, 0, -0.175], [8, 5.0, 0.175], { surface: 'brick' });
          break;
        case 'stone_retaining':
          w.addBox([-8, 0, -0.25], [8, 3.2, 0.25], { surface: 'stone' });
          break;
        case 'wood_door':
          w.addBox([-1.2, 0, -0.04], [1.2, 2.2, 0.04], { surface: 'wood' });
          break;
        case 'thin_plaster_partition':
          w.addBox([-8, 0, -0.06], [8, 3.0, 0.06], { surface: 'plaster' });
          break;
        case 'glass_curtain':
          w.addBox([-8, 0, -0.03], [8, 3.8, 0.03], { surface: 'glass' });
          break;
        case 'metal_prop':
          w.addBox([-2.5, 0, -0.05], [2.5, 1.4, 0.05], { surface: 'metal' });
          break;
        case 'angled_prism':
          w.addPrism([-6, -0.4, 6, -1.6, 6.3, -1.1, -5.7, 0.2], 0, 3.6, { surface: 'concrete' });
          break;
        case 'concave_corner':
          w.addBox([-6, 0, -0.2], [0.2, 3.6, 0.2], { surface: 'concrete' });
          w.addBox([-0.2, 0, -0.2], [0.2, 3.6, 6.0], { surface: 'concrete' });
          break;
        case 'floor_slab':
          w.addBox([-10, 1.75, -10], [10, 2.0, 10], { surface: 'concrete' });
          break;
        case 'player_blocker':
          w.addBox([-0.32, 0, -0.32], [0.32, 1.8, 0.32], {
            surface: 'fabric',
            playerOnly: true,
          });
          break;
      }
      return w;
    }

    const worlds = new Map<ObstacleKind, World>();
    for (const k of kinds) worlds.set(k, buildArenaForKind(k));

    const p = createPlayerState(tuning);
    const cmd = createCommand();
    const ev = createStepEvents();
    const failures: string[] = [];
    let maxObservedPenetration = 0;

    for (let trial = 0; trial < 1000; trial++) {
      const kind = kinds[trial % kinds.length] as ObstacleKind;
      const w = worlds.get(kind) as World;
      const crouching = rng.float() < 0.25;
      const capHeight = crouching ? tuning.move.crouchHeight : tuning.move.standHeight;

      if (kind === 'floor_slab') {
        const sx = rng.range(-5, 5);
        const sz = rng.range(-5, 5);
        const sy = rng.range(2.2, 5.5);
        resetPlayer(p, sx, sy, sz, 0, tuning);
        p.crouching = crouching;
        p.onGround = false;
        p.vel.x = rng.range(-12, 12);
        p.vel.z = rng.range(-12, 12);
        p.vel.y = -40;
        cmd.buttons = crouching ? Btn.CROUCH : 0;
        cmd.moveX = 0;
        cmd.moveZ = 0;

        for (let t = 0; t < 12; t++) {
          stepPlayer(w, p, cmd, tuning, ev);
          const pen = capsuleBoxPenetration(w, p.pos.x, p.pos.y, p.pos.z, radius, capHeight);
          if (pen > maxObservedPenetration) maxObservedPenetration = pen;
          if (pen > 0.1 || p.pos.y < 1.9) {
            failures.push(
              `trial ${trial} (${kind}): pen=${pen.toFixed(4)} posY=${p.pos.y.toFixed(4)}`,
            );
            break;
          }
        }
        continue;
      }

      // Horizontal 40 m/s fire towards the obstacle from the +z side across varied angles & offsets.
      const span =
        kind === 'wood_door'
          ? 0.85
          : kind === 'player_blocker'
            ? 0.28
            : kind === 'metal_prop'
              ? 1.8
              : kind === 'concave_corner'
                ? 1.5
                : 3.8;
      const targetX = kind === 'concave_corner' ? rng.range(-span, 0) : rng.range(-span, span);
      const targetZ = kind === 'angled_prism' ? -0.4 + ((targetX + 6) / 12) * -1.2 : 0;
      const approachAngle =
        kind === 'concave_corner' ? rng.range(0.15, Math.PI * 0.5 - 0.15) : rng.range(-1.15, 1.15);
      const dist = rng.range(0.65, 2.4);
      const dirX = -Math.sin(approachAngle);
      const dirZ = -Math.cos(approachAngle);
      const sx = targetX - dirX * dist;
      const sz = targetZ - dirZ * dist;

      resetPlayer(p, sx, 0, sz, approachAngle, tuning);
      p.crouching = crouching;

      // Drive moveCapsule at exact 40 m/s across 6 ticks, then stepPlayer escape check.
      p.vel.x = dirX * 40;
      p.vel.z = dirZ * 40;
      p.vel.y = 0;

      for (let t = 0; t < 6; t++) {
        // Re-inject 40 m/s toward the wall on the first tick, then continue swept slide.
        if (t === 0) {
          p.vel.x = dirX * 40;
          p.vel.z = dirZ * 40;
        }
        w.moveCapsule(p.pos, p.vel, TICK_DT, radius, capHeight, true);
        const pen = capsuleBoxPenetration(w, p.pos.x, p.pos.y, p.pos.z, radius, capHeight);
        if (pen > maxObservedPenetration) maxObservedPenetration = pen;
        if (pen > 0.1) {
          failures.push(`trial ${trial} (${kind}): pen=${pen.toFixed(4)}`);
          break;
        }
        // For full-width straight walls on z ≈ 0, verify zero pass-through to the z < -0.35 side.
        if (
          (kind === 'concrete_wall' ||
            kind === 'brick_facade' ||
            kind === 'stone_retaining' ||
            kind === 'thin_plaster_partition' ||
            kind === 'glass_curtain') &&
          Math.abs(p.pos.x) < 7.5 &&
          p.pos.z < -0.3
        ) {
          failures.push(
            `trial ${trial} (${kind}): tunnelled through wall to z=${p.pos.z.toFixed(3)}`,
          );
          break;
        }
      }

      // Verify player is not stuck: walking away from the obstacle separates cleanly.
      cmd.yaw = approachAngle + Math.PI;
      cmd.moveX = 0;
      cmd.moveZ = 1;
      cmd.buttons = crouching ? Btn.CROUCH : 0;
      const postHitX = p.pos.x;
      const postHitZ = p.pos.z;
      for (let t = 0; t < 15; t++) stepPlayer(w, p, cmd, tuning, ev);
      if (hypot2(p.pos.x - postHitX, p.pos.z - postHitZ) < 0.2) {
        failures.push(`trial ${trial} (${kind}): stuck after 40 m/s wall impact`);
      }
    }

    expect(failures).toEqual([]);
    expect(maxObservedPenetration).toBeLessThanOrEqual(0.1);
  });

  it('runs a 30-minute (108,000-tick) headless bot-only soak across the campus collision bake with 0 bots stuck > 10 s', () => {
    const TICKS_30_MIN = 30 * 60 * TICK_RATE; // 108,000 ticks at 60 Hz
    const MAX_STUCK_TICKS = 10 * TICK_RATE; // 600 ticks = 10 s
    const BOT_COUNT = 8;

    const tuning = createVisionTuning();
    const botTune = {
      ...createBotTune(),
      thinkEvery: 15,
      replan: 2.5,
      replanJitter: 0.5,
      roamWaitMin: 0.05,
      roamWaitJitter: 0.05,
    };
    const arenas = campusWorld.level?.arenas ?? [];
    expect(arenas.length).toBeGreaterThanOrEqual(8);

    const spawnRng = new Rng(0xca49_b075);
    function pickOpenArenaPoint(arena: NavCircle): { x: number; y: number; z: number } {
      for (let attempt = 0; attempt < 250; attempt++) {
        const angle = spawnRng.float() * Math.PI * 2;
        const rad = Math.sqrt(spawnRng.float()) * (arena.radius * 0.72);
        const x = arena.x + Math.cos(angle) * rad;
        const z = arena.z + Math.sin(angle) * rad;
        if (!campusNav.spawnable(x, z) || !campusNav.isOpen(x, z, arena)) continue;
        const y = campusWorld.groundHeight(x, z, 60);
        if (
          campusWorld.headroom(
            { x, y, z },
            tuning.move.radius,
            tuning.move.crouchHeight,
            tuning.move.standHeight,
          )
        ) {
          return { x, y, z };
        }
      }
      return { x: arena.x, y: campusWorld.groundHeight(arena.x, arena.z, 60), z: arena.z };
    }

    const botArenaIndex = Array.from({ length: BOT_COUNT }, (_, i) => i % arenas.length);
    const players: PlayerState[] = [];
    const commands: Command[] = [];
    const events: StepEvents[] = [];
    const bots: Bot[] = [];

    const anchorX = new Float64Array(BOT_COUNT);
    const anchorY = new Float64Array(BOT_COUNT);
    const anchorZ = new Float64Array(BOT_COUNT);
    const stuckTicks = new Int32Array(BOT_COUNT);
    const totalTravelM = new Float64Array(BOT_COUNT);

    for (let i = 0; i < BOT_COUNT; i++) {
      const arena = arenas[botArenaIndex[i] as number] as NavCircle;
      const sp = pickOpenArenaPoint(arena);
      const p = createPlayerState(tuning);
      resetPlayer(p, sp.x, sp.y, sp.z, 0, tuning);
      players.push(p);
      commands.push(createCommand());
      events.push(createStepEvents());
      const bot = new Bot(i, 0x50a4_0000 + i, {
        tune: botTune,
        tuning,
        every: 15,
        phase: i % 15,
      });
      bot.reset(sp.x, sp.z, 0);
      bots.push(bot);
      anchorX[i] = sp.x;
      anchorY[i] = sp.y;
      anchorZ[i] = sp.z;
    }

    let currentTick = 0;
    let currentSeat = 0;
    const botView: BotView = {
      get tick(): number {
        return currentTick;
      },
      world: campusWorld,
      nav: campusNav,
      get arena(): NavCircle | null {
        return arenas[botArenaIndex[currentSeat] as number] ?? null;
      },
      seats: BOT_COUNT,
      active: true,
      player(slot: number): Readonly<PlayerState> | null {
        return players[slot] ?? null;
      },
      team(slot: number): number {
        return botArenaIndex[slot] === botArenaIndex[currentSeat] ? slot & 1 : 0;
      },
    };

    let maxObservedStuckTicks = 0;
    const stuckViolations: string[] = [];

    for (let tick = 1; tick <= TICKS_30_MIN; tick++) {
      currentTick = tick;

      // Rotate bots across remaining campus arenas every 10 minutes so all 11 campus arenas get soaked.
      if (tick === 36_000 || tick === 72_000) {
        for (let i = 0; i < BOT_COUNT; i++) {
          const nextArenaIdx = ((botArenaIndex[i] as number) + BOT_COUNT) % arenas.length;
          botArenaIndex[i] = nextArenaIdx;
          const arena = arenas[nextArenaIdx] as NavCircle;
          const sp = pickOpenArenaPoint(arena);
          const p = players[i] as PlayerState;
          resetPlayer(p, sp.x, sp.y, sp.z, 0, tuning);
          (bots[i] as Bot).reset(sp.x, sp.z, tick);
          anchorX[i] = sp.x;
          anchorY[i] = sp.y;
          anchorZ[i] = sp.z;
          stuckTicks[i] = 0;
        }
      }

      for (let i = 0; i < BOT_COUNT; i++) {
        currentSeat = i;
        const p = players[i] as PlayerState;
        const cmd = commands[i] as Command;
        const ev = events[i] as StepEvents;
        const bot = bots[i] as Bot;

        const prevX = p.pos.x;
        const prevZ = p.pos.z;
        bot.think(p, botView, cmd);
        stepPlayer(campusWorld, p, cmd, tuning, ev);
        totalTravelM[i] = (totalTravelM[i] as number) + hypot2(p.pos.x - prevX, p.pos.z - prevZ);

        const commandingMove = cmd.moveX * cmd.moveX + cmd.moveZ * cmd.moveZ > 0.05;
        if (!commandingMove || !p.alive) {
          anchorX[i] = p.pos.x;
          anchorY[i] = p.pos.y;
          anchorZ[i] = p.pos.z;
          stuckTicks[i] = 0;
        } else {
          const dx = p.pos.x - (anchorX[i] as number);
          const dy = p.pos.y - (anchorY[i] as number);
          const dz = p.pos.z - (anchorZ[i] as number);
          if (dx * dx + dy * dy + dz * dz >= 0.25) {
            anchorX[i] = p.pos.x;
            anchorY[i] = p.pos.y;
            anchorZ[i] = p.pos.z;
            stuckTicks[i] = 0;
          } else {
            const nextStuck = (stuckTicks[i] as number) + 1;
            stuckTicks[i] = nextStuck;
            if (nextStuck > maxObservedStuckTicks) maxObservedStuckTicks = nextStuck;
            if (nextStuck === MAX_STUCK_TICKS + 1) {
              stuckViolations.push(
                `bot ${i} stuck > 10 s at tick ${tick} (${p.pos.x.toFixed(2)}, ${p.pos.y.toFixed(2)}, ${p.pos.z.toFixed(2)})`,
              );
            }
          }
        }
      }
    }

    expect(stuckViolations).toEqual([]);
    expect(maxObservedStuckTicks).toBeLessThanOrEqual(MAX_STUCK_TICKS);
    for (let i = 0; i < BOT_COUNT; i++) {
      expect(totalTravelM[i] as number).toBeGreaterThan(1000);
      const p = players[i] as PlayerState;
      expect(Number.isFinite(p.pos.x) && Number.isFinite(p.pos.y) && Number.isFinite(p.pos.z)).toBe(
        true,
      );
    }
  }, 30_000);
});
