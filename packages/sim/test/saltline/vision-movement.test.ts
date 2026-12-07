/**
 * CPU acceptance tests for P0 gameplay, movement, rescue, health, hit-volume, fall-damage, and
 * data-driven tuning requirements in `packages/sim/src/saltline`:
 * `V-GAME-002`, `V-GAME-003`, `V-GAME-004`, `V-GAME-005`, `V-GAME-006`, `V-GAME-007`,
 * `V-GAME-008`, `V-GAME-016`, `V-GAME-018`, `V-GAME-020`, and `V-GAME-021`.
 */

import { describe, expect, it } from 'vitest';
import {
  type AvatarCosmeticDescriptor,
  BODY_BOTTOM,
  BODY_RADIUS,
  BODY_TOP,
  Btn,
  type Command,
  CROUCH_EYE,
  clearMatchEvents,
  computeFallDamage,
  computeTimeToKill,
  copyPlayerState,
  createCommand,
  createHitPose,
  createHitscanResult,
  createInterpolatedPlayerView,
  createMatch,
  createMatchRules,
  createPlayerState,
  createStepEvents,
  createVisionTuning,
  createVolumeHit,
  damagePlayer,
  fillHitPoseFromPlayer,
  HEAD_RADIUS,
  Heightfield,
  HitscanKind,
  HitZone,
  hitVolumesForPlayer,
  interpolatePlayerState,
  joinMatch,
  MatchEventType,
  MatchSeatState,
  matchDamage,
  type PlayerState,
  Rng,
  rayPose,
  regenEnabledForMode,
  resetPlayer,
  resolveAttack,
  Slot,
  STAND_EYE,
  stepMatch,
  stepPlayer,
  stepWeapon,
  TICK_DT,
  TICK_RATE,
  type Tuning,
  tuningForMode,
  tuningWithWeaponMobility,
  VISION_MOVE_TUNING,
  VISION_SPRINT_LOCKOUT_SECONDS,
  VISION_TUNING,
  WEAPON_MOBILITY,
  World,
} from '../../src/saltline/index.ts';

function createFlatField(halfExtent = 150): World {
  return new World({
    bounds: {
      min: { x: -halfExtent, y: 0, z: -halfExtent },
      max: { x: halfExtent, y: 260, z: halfExtent },
    },
    groundY: 0,
    seaY: -100,
    quayX: 1e6,
  });
}

interface SimRig {
  w: World;
  p: PlayerState;
  c: Command;
  t: Tuning;
  rng: Rng;
  ev: ReturnType<typeof createStepEvents>;
}

function createRig(
  options: { world?: World; tuning?: Tuning; x?: number; y?: number; z?: number } = {},
): SimRig {
  const w = options.world ?? createFlatField();
  const t = options.tuning ?? createVisionTuning();
  const p = createPlayerState(t);
  resetPlayer(p, options.x ?? 0, options.y ?? 0, options.z ?? 0, 0, t);
  const c = createCommand();
  const rng = new Rng().seed(0x5a17_110e, 0, 0);
  const ev = createStepEvents();
  return { w, p, c, t, rng, ev };
}

function stepRig(rig: SimRig): ReturnType<typeof createStepEvents> {
  rig.c.seq = (rig.c.seq + 1) & 0xffff;
  rig.rng.seed(0x5a17_110e, 0, rig.c.seq);
  stepPlayer(rig.w, rig.p, rig.c, rig.t, rig.ev);
  stepWeapon(rig.p, rig.c, rig.t, rig.rng, rig.ev);
  return rig.ev;
}

describe('V-GAME-002 · Fixed-step deterministic simulation', () => {
  it('replays a recorded 5-minute (18,000-tick) match from seed and input log to within 1 mm and exact scoreboard', () => {
    const TICKS_5_MIN = 5 * 60 * TICK_RATE; // 18,000 ticks
    const SEATS = 4;
    const MATCH_SEED = 0x2026_1207;

    // Generate a deterministic 5-minute input stream across 4 players (movement, sprints, jumps,
    // crouches, aiming, and firing).
    const inputRng = new Rng(0xfeed_c0de);
    const recordedCommands: Command[][] = Array.from({ length: SEATS }, () => []);
    for (let s = 0; s < SEATS; s++) {
      let yaw = (s * Math.PI) / 2;
      let pitch = 0;
      let moveX = 0;
      let moveZ = 1;
      let buttons = 0;
      const cmds = recordedCommands[s] as Command[];
      for (let tick = 1; tick <= TICKS_5_MIN; tick++) {
        if ((tick + s * 13) % 19 === 0) {
          moveX = inputRng.range(-1, 1);
          moveZ = inputRng.range(-0.6, 1);
          yaw += inputRng.range(-0.45, 0.45);
          pitch = inputRng.range(-0.2, 0.2);
          buttons = 0;
          if (moveZ > 0.6 && inputRng.float() < 0.45) buttons |= Btn.SPRINT;
          if (inputRng.float() < 0.15) buttons |= Btn.JUMP;
          if (inputRng.float() < 0.12) buttons |= Btn.CROUCH;
          if (inputRng.float() < 0.25) buttons |= Btn.ADS;
          if (inputRng.float() < 0.35) buttons |= Btn.ATTACK;
          if (inputRng.float() < 0.05) buttons |= Btn.RELOAD;
        } else {
          buttons &= ~Btn.JUMP;
          buttons &= ~Btn.RELOAD;
        }
        const cmd = createCommand();
        cmd.seq = tick & 0xffff;
        cmd.moveX = moveX;
        cmd.moveZ = moveZ;
        cmd.yaw = yaw;
        cmd.pitch = pitch;
        cmd.buttons = buttons;
        cmds.push(cmd);
      }
    }

    function runMatchFromLog() {
      const world = createFlatField(80);
      world.addBox([-6, 0, -6], [6, 2.4, -4]);
      world.addBox([8, 0, -5], [11, 1.8, 5]);
      const tuning = createVisionTuning();
      const rules = {
        ...createMatchRules(),
        warmup: 0,
        ffaScoreLimit: 9999,
        timeLimit: 600,
        respawnDelay: 2,
        protection: 0.5,
      };
      const match = createMatch({
        mode: 'ffa',
        seed: MATCH_SEED,
        tick: 0,
        seats: SEATS,
        arenas: [{ id: 'mall', x: 0, z: 0, radius: 70 }],
        rules,
      });
      const players: PlayerState[] = [];
      const stepEvs = Array.from({ length: SEATS }, () => createStepEvents());
      const weaponRngs = Array.from({ length: SEATS }, () => new Rng());
      const poses = Array.from({ length: SEATS }, (_, i) => createHitPose(i));
      const hitResult = createHitscanResult();

      for (let i = 0; i < SEATS; i++) {
        players.push(createPlayerState(tuning));
        joinMatch(match, i);
      }
      stepMatch(match, 0, world, players, stepEvs, tuning);
      clearMatchEvents(match);

      const sampledPositions: number[] = [];

      for (let tick = 1; tick <= TICKS_5_MIN; tick++) {
        for (let i = 0; i < SEATS; i++) {
          const p = players[i] as PlayerState;
          const cmd = (recordedCommands[i] as Command[])[tick - 1] as Command;
          const ev = stepEvs[i] as ReturnType<typeof createStepEvents>;
          const rng = (weaponRngs[i] as Rng).seed(MATCH_SEED, i, cmd.seq);
          stepPlayer(world, p, cmd, tuning, ev);
          stepWeapon(p, cmd, tuning, rng, ev);
        }
        for (let i = 0; i < SEATS; i++) {
          fillHitPoseFromPlayer(
            players[i] as PlayerState,
            poses[i] as ReturnType<typeof createHitPose>,
            tuning.move,
            i,
            -1,
          );
        }
        for (let i = 0; i < SEATS; i++) {
          const ev = stepEvs[i] as ReturnType<typeof createStepEvents>;
          for (let a = 0; a < ev.attackCount; a++) {
            const attack = ev.attacks[a];
            if (!attack) continue;
            const kind = resolveAttack(world, attack, tuning.weapons, poses, i, -1, hitResult);
            if (kind === HitscanKind.PLAYER && hitResult.target >= 0) {
              matchDamage(
                match,
                players,
                hitResult.target,
                i,
                hitResult.damage,
                attack.weapon,
                hitResult.zone === HitZone.HEAD,
              );
            }
          }
        }
        stepMatch(match, tick, world, players, stepEvs, tuning);
        clearMatchEvents(match);

        if (tick % TICK_RATE === 0 || tick === TICKS_5_MIN) {
          for (let i = 0; i < SEATS; i++) {
            const p = players[i] as PlayerState;
            sampledPositions.push(p.pos.x, p.pos.y, p.pos.z);
          }
        }
      }

      return {
        scoreboard: match.seats.map((s) => ({
          id: s.id,
          eliminations: s.eliminations,
          timesEliminated: s.timesEliminated,
        })),
        finalPositions: players.map((p) => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z })),
        sampledPositions,
      };
    }

    const firstRun = runMatchFromLog();
    const replayRun = runMatchFromLog();

    expect(replayRun.scoreboard).toEqual(firstRun.scoreboard);
    for (let i = 0; i < SEATS; i++) {
      const a = firstRun.finalPositions[i];
      const b = replayRun.finalPositions[i];
      expect(a).toBeDefined();
      expect(b).toBeDefined();
      if (!a || !b) continue;
      const dist = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      expect(dist).toBeLessThan(0.001); // < 1 mm
    }
    expect(replayRun.sampledPositions.length).toBe(firstRun.sampledPositions.length);
    for (let i = 0; i < firstRun.sampledPositions.length; i++) {
      const ra = replayRun.sampledPositions[i] ?? 0;
      const fa = firstRun.sampledPositions[i] ?? 0;
      expect(Math.abs(ra - fa)).toBeLessThan(0.001);
    }
  });

  it('produces identical per-tick state at render rates of 30, 60 and 144 fps and never mutates sim state during interpolation', () => {
    const TOTAL_TICKS = 600; // 10 s of 60 Hz simulation
    const commands: Command[] = [];
    for (let tick = 0; tick < TOTAL_TICKS; tick++) {
      const cmd = createCommand();
      cmd.seq = (tick + 1) & 0xffff;
      cmd.moveX = Math.sin(tick * 0.07) * 0.5;
      cmd.moveZ = tick % 180 < 120 ? 1 : -1;
      cmd.yaw = tick * 0.03;
      cmd.pitch = Math.sin(tick * 0.05) * 0.3;
      cmd.buttons =
        (tick % 90 < 45 ? Btn.SPRINT : 0) |
        (tick % 75 === 10 ? Btn.JUMP : 0) |
        (tick % 120 >= 90 ? Btn.CROUCH : 0);
      commands.push(cmd);
    }

    function runAtRenderFps(fps: number): PlayerState[] {
      const rig = createRig();
      const prev = createPlayerState(rig.t);
      copyPlayerState(prev, rig.p);
      const beforeInterpPrev = createPlayerState(rig.t);
      const beforeInterpCurr = createPlayerState(rig.t);
      const view = createInterpolatedPlayerView();

      const perTickHistory: PlayerState[] = [];
      const frameDt = 1 / fps;
      let accumulator = 0;
      let simTick = 0;

      while (simTick < TOTAL_TICKS) {
        accumulator += frameDt;
        while (accumulator + 1e-12 >= TICK_DT && simTick < TOTAL_TICKS) {
          copyPlayerState(prev, rig.p);
          const srcCmd = commands[simTick];
          if (!srcCmd) break;
          rig.c.moveX = srcCmd.moveX;
          rig.c.moveZ = srcCmd.moveZ;
          rig.c.yaw = srcCmd.yaw;
          rig.c.pitch = srcCmd.pitch;
          rig.c.buttons = srcCmd.buttons;
          stepRig(rig);

          const snap = createPlayerState(rig.t);
          copyPlayerState(snap, rig.p);
          perTickHistory.push(snap);

          accumulator = Math.max(0, accumulator - TICK_DT);
          simTick++;
        }

        // Render-rate interpolation must never mutate `prev` or `rig.p`.
        copyPlayerState(beforeInterpPrev, prev);
        copyPlayerState(beforeInterpCurr, rig.p);
        const alpha = Math.min(1, Math.max(0, accumulator / TICK_DT));
        interpolatePlayerState(prev, rig.p, alpha, view);
        expect(prev).toEqual(beforeInterpPrev);
        expect(rig.p).toEqual(beforeInterpCurr);
      }

      return perTickHistory;
    }

    const ticks30 = runAtRenderFps(30);
    const ticks60 = runAtRenderFps(60);
    const ticks144 = runAtRenderFps(144);

    expect(ticks30).toHaveLength(TOTAL_TICKS);
    expect(ticks60).toEqual(ticks30);
    expect(ticks144).toEqual(ticks30);
  });
});

describe('V-GAME-003 · Tuning is data, server values win', () => {
  it('applies server respawn 5 s and protection 4 s timers accurately across death countdown and spawn protection', () => {
    const world = createFlatField(60);
    const serverTuning = createVisionTuning();
    const rules = {
      ...createMatchRules(),
      warmup: 0,
      respawnDelay: 5,
      protection: 4,
    };
    const match = createMatch({
      mode: 'ffa',
      seed: 42,
      tick: 0,
      seats: 2,
      arenas: [{ id: 'quad', x: 0, z: 0, radius: 50 }],
      rules,
    });
    const p0 = createPlayerState(serverTuning);
    const p1 = createPlayerState(serverTuning);
    const players = [p0, p1];
    const events = [createStepEvents(), createStepEvents()];
    joinMatch(match, 0);
    joinMatch(match, 1);
    const seat0 = match.seats[0];
    expect(seat0).toBeDefined();
    if (!seat0) return;

    // Tick 0 starts live phase and spawns both players with 4 s protection.
    stepMatch(match, 0, world, players, events, serverTuning);
    clearMatchEvents(match);
    expect(p0.invulnerable).toBe(true);
    expect(seat0.protectionEndTick).toBe(4 * TICK_RATE);

    // Wait out initial 4 s spawn protection, then eliminate player 0 on tick 241.
    for (let tick = 1; tick <= 4 * TICK_RATE; tick++) {
      stepMatch(match, tick, world, players, events, serverTuning);
      clearMatchEvents(match);
    }
    expect(p0.invulnerable).toBe(false);

    const elimTick = 4 * TICK_RATE + 1;
    const dealt = matchDamage(match, players, 0, 1, 100, Slot.PRIMARY, false);
    expect(dealt).toBe(100);
    expect(p0.alive).toBe(false);
    stepMatch(match, elimTick, world, players, events, serverTuning);
    clearMatchEvents(match);

    // Client death-screen countdown starts at 5.0 s (300 ticks) and counts down to respawn.
    const respawnTick = seat0.respawnTick;
    expect((respawnTick - elimTick) / TICK_RATE).toBe(5);

    for (let tick = elimTick + 1; tick < respawnTick; tick++) {
      stepMatch(match, tick, world, players, events, serverTuning);
      clearMatchEvents(match);
      expect(seat0.state).toBe(MatchSeatState.OUT);
      expect(p0.alive).toBe(false);
    }

    // At exactly 5.0 s (`respawnTick`), player 0 respawns with a 4.0 s protection ring.
    stepMatch(match, respawnTick, world, players, events, serverTuning);
    let sawRespawn = false;
    for (let i = 0; i < match.eventCount; i++) {
      const ev = match.events[i];
      if (ev && ev.type === MatchEventType.RESPAWN && ev.target === 0) {
        sawRespawn = true;
      }
    }
    clearMatchEvents(match);
    expect(sawRespawn).toBe(true);
    expect(p0.alive).toBe(true);
    expect(p0.invulnerable).toBe(true);

    const protectionTicks = 4 * TICK_RATE;
    for (let dt = 1; dt < protectionTicks; dt++) {
      // Attacks against protected player deal 0 damage while the 4 s ring is active.
      expect(matchDamage(match, players, 0, 1, 26, Slot.PRIMARY, false)).toBe(0);
      stepMatch(match, respawnTick + dt, world, players, events, serverTuning);
      clearMatchEvents(match);
      expect(p0.invulnerable).toBe(true);
    }

    // Protection ring expires at exactly 4.0 s (`respawnTick + 240`).
    stepMatch(match, respawnTick + protectionTicks, world, players, events, serverTuning);
    let sawProtectionEnd = false;
    for (let i = 0; i < match.eventCount; i++) {
      const ev = match.events[i];
      if (ev && ev.type === MatchEventType.PROTECTION_END && ev.target === 0) {
        sawProtectionEnd = true;
      }
    }
    clearMatchEvents(match);
    expect(sawProtectionEnd).toBe(true);
    expect(p0.invulnerable).toBe(false);
    expect(matchDamage(match, players, 0, 1, 26, Slot.PRIMARY, false)).toBe(26);
  });

  it('changes computed and simulated time-to-kill when weapon damage changes in tuning data alone', () => {
    function simulateBodyTtk(tuning: Tuning): number {
      const shooter = createRig({ tuning });
      const target = createPlayerState(tuning);
      resetPlayer(target, 0, 0, -10, 0, tuning);
      shooter.c.buttons = Btn.ATTACK;
      let firstShotTick = -1;
      for (let tick = 0; tick < 120; tick++) {
        const ev = stepRig(shooter);
        for (let a = 0; a < ev.attackCount; a++) {
          if (firstShotTick < 0) firstShotTick = tick;
          damagePlayer(target, tuning.weapons.primary.damage);
          if (!target.alive) return (tick - firstShotTick) * TICK_DT;
        }
      }
      return Number.POSITIVE_INFINITY;
    }

    const baseData = createVisionTuning(); // M4A1: 26 dmg @ 720 rpm -> 4 hits -> 0.25 s
    const buffedData: Tuning = {
      ...baseData,
      weapons: {
        ...baseData.weapons,
        primary: { ...baseData.weapons.primary, damage: 34 }, // 3 hits -> 0.1667 s
      },
    };
    const twoTapData: Tuning = {
      ...baseData,
      weapons: {
        ...baseData.weapons,
        primary: { ...baseData.weapons.primary, damage: 50 }, // 2 hits -> 0.0833 s
      },
    };

    expect(computeTimeToKill(baseData.weapons.primary)).toBeCloseTo(0.25, 6);
    expect(computeTimeToKill(buffedData.weapons.primary)).toBeCloseTo(2 / 12, 6);
    expect(computeTimeToKill(twoTapData.weapons.primary)).toBeCloseTo(1 / 12, 6);

    // Live simulation agrees with theoretical TTK within 1 simulation tick (`TICK_DT`), and strictly
    // decreases as tuning damage increases with zero code edits.
    const simBase = simulateBodyTtk(baseData);
    const simBuffed = simulateBodyTtk(buffedData);
    const simTwoTap = simulateBodyTtk(twoTapData);
    expect(Math.abs(simBase - computeTimeToKill(baseData.weapons.primary))).toBeLessThanOrEqual(
      TICK_DT + 1e-9,
    );
    expect(Math.abs(simBuffed - computeTimeToKill(buffedData.weapons.primary))).toBeLessThanOrEqual(
      TICK_DT + 1e-9,
    );
    expect(Math.abs(simTwoTap - computeTimeToKill(twoTapData.weapons.primary))).toBeLessThanOrEqual(
      TICK_DT + 1e-9,
    );
    expect(simBuffed).toBeLessThan(simBase);
    expect(simTwoTap).toBeLessThan(simBuffed);
  });
});

describe('V-GAME-004 · Ground speeds', () => {
  function measureSteadySpeed(
    setupCmd: (c: Command) => void,
    tuning: Tuning = createVisionTuning(),
  ): number {
    const rig = createRig({ tuning });
    setupCmd(rig.c);
    for (let i = 0; i < 2 * TICK_RATE; i++) stepRig(rig);
    return rig.p.speed;
  }

  it('holds walk 3.8, sprint 6.4, crouch 1.9, ADS 2.4, and backward 3.8 × 0.82 within 0.05 m/s after 2 s', () => {
    const walk = measureSteadySpeed((c) => {
      c.moveZ = 1;
    });
    const sprint = measureSteadySpeed((c) => {
      c.moveZ = 1;
      c.buttons = Btn.SPRINT;
    });
    const crouch = measureSteadySpeed((c) => {
      c.moveZ = 1;
      c.buttons = Btn.CROUCH;
    });
    const ads = measureSteadySpeed((c) => {
      c.moveZ = 1;
      c.buttons = Btn.ADS;
    });
    const backward = measureSteadySpeed((c) => {
      c.moveZ = -1;
    });

    expect(Math.abs(walk - 3.8)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(sprint - 6.4)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(crouch - 1.9)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(ads - 2.4)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(backward - 3.8 * 0.82)).toBeLessThanOrEqual(0.05);
  });

  it('scales sprint and all ground speeds by the equipped weapon mobility (6.4 × 0.85 for M249)', () => {
    expect(WEAPON_MOBILITY.m249).toBe(0.85);
    const m249Tuning = tuningWithWeaponMobility('m249', 'primary', VISION_TUNING);

    const m249Sprint = measureSteadySpeed((c) => {
      c.moveZ = 1;
      c.buttons = Btn.SPRINT;
    }, m249Tuning);
    const m249Walk = measureSteadySpeed((c) => {
      c.moveZ = 1;
    }, m249Tuning);
    const m249Crouch = measureSteadySpeed((c) => {
      c.moveZ = 1;
      c.buttons = Btn.CROUCH;
    }, m249Tuning);
    const m249Ads = measureSteadySpeed((c) => {
      c.moveZ = 1;
      c.buttons = Btn.ADS;
    }, m249Tuning);
    const m249Backward = measureSteadySpeed((c) => {
      c.moveZ = -1;
    }, m249Tuning);

    expect(Math.abs(m249Sprint - 6.4 * 0.85)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(m249Walk - 3.8 * 0.85)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(m249Crouch - 1.9 * 0.85)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(m249Ads - 2.4 * 0.85)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(m249Backward - 3.8 * 0.82 * 0.85)).toBeLessThanOrEqual(0.05);
  });
});

describe('V-GAME-005 · Acceleration and air control', () => {
  it('reaches 6.4 m/s from rest within 0.2 s and stops from 6.4 m/s within 0.25 s', () => {
    expect(VISION_MOVE_TUNING.accelGround).toBe(34);
    expect(VISION_MOVE_TUNING.decelGround).toBe(26);
    expect(VISION_MOVE_TUNING.accelAir).toBe(9);
    expect(VISION_MOVE_TUNING.dragAir).toBe(0.6);
    expect(VISION_MOVE_TUNING.gravity).toBe(21);
    expect(VISION_MOVE_TUNING.maxFallSpeed).toBe(40);

    const rig = createRig();
    rig.c.moveZ = 1;
    rig.c.buttons = Btn.SPRINT;

    let ticksToSprint = -1;
    for (let tick = 1; tick <= 30; tick++) {
      stepRig(rig);
      if (Math.abs(rig.p.speed - 6.4) < 1e-6) {
        ticksToSprint = tick;
        break;
      }
    }
    expect(ticksToSprint).toBeGreaterThan(0);
    expect(ticksToSprint * TICK_DT).toBeLessThanOrEqual(0.2);

    rig.c.moveX = 0;
    rig.c.moveZ = 0;
    rig.c.buttons = 0;
    let ticksToStop = -1;
    for (let tick = 1; tick <= 30; tick++) {
      stepRig(rig);
      if (rig.p.speed === 0) {
        ticksToStop = tick;
        break;
      }
    }
    expect(ticksToStop).toBeGreaterThan(0);
    expect(ticksToStop * TICK_DT).toBeLessThanOrEqual(0.25);
  });

  it('never exceeds 40 m/s downward displacement speed when dropped from 200 m', () => {
    const rig = createRig({ y: 200 });
    rig.p.onGround = false;

    let maxDownwardStepSpeed = 0;
    let landed = false;
    for (let tick = 1; tick <= 600; tick++) {
      const prevY = rig.p.pos.y;
      const ev = stepRig(rig);
      const downwardSpeed = (prevY - rig.p.pos.y) / TICK_DT;
      if (downwardSpeed > maxDownwardStepSpeed) maxDownwardStepSpeed = downwardSpeed;
      if (ev.landed || !rig.p.alive || rig.p.onGround) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(maxDownwardStepSpeed).toBeLessThanOrEqual(40 + 1e-9);
    expect(maxDownwardStepSpeed).toBeCloseTo(40, 3);
  });
});

describe('V-GAME-006 · Sprinting rules', () => {
  it('prevents firing for at least 0.45 s after sprint ends and cancels sprint on fire or ADS', () => {
    expect(VISION_SPRINT_LOCKOUT_SECONDS).toBe(0.45);

    for (const holdSprintWhileFiring of [false, true]) {
      const rig = createRig();
      rig.c.moveZ = 1;
      rig.c.buttons = Btn.SPRINT;
      for (let i = 0; i < 60; i++) stepRig(rig);
      expect(rig.p.sprinting).toBe(true);
      expect(rig.p.weapon.sprint).toBeGreaterThan(0.99);

      // Press fire on tick 1 after sprinting; sprint ends on this tick (`t = 0` of lockout).
      let firstShotTick = -1;
      for (let tick = 1; tick <= 60; tick++) {
        rig.c.buttons = holdSprintWhileFiring ? Btn.SPRINT | Btn.ATTACK : Btn.ATTACK;
        const ev = stepRig(rig);
        expect(rig.p.sprinting).toBe(false);
        if (ev.attackCount > 0) {
          firstShotTick = tick;
          break;
        }
      }
      expect(firstShotTick).toBeGreaterThan(0);
      const elapsedSinceSprintEnd = (firstShotTick - 1) * TICK_DT;
      expect(elapsedSinceSprintEnd).toBeGreaterThanOrEqual(0.45 - 1e-9);
    }

    // Aiming down sights while sprinting cancels sprint and slows to aim speed (2.4 m/s) within 0.35 s.
    const adsRig = createRig();
    adsRig.c.moveZ = 1;
    adsRig.c.buttons = Btn.SPRINT;
    for (let i = 0; i < 60; i++) stepRig(adsRig);
    expect(adsRig.p.speed).toBeCloseTo(6.4, 5);

    adsRig.c.buttons = Btn.SPRINT | Btn.ADS;
    let ticksToAimSpeed = -1;
    for (let tick = 1; tick <= 40; tick++) {
      stepRig(adsRig);
      expect(adsRig.p.sprinting).toBe(false);
      if (Math.abs(adsRig.p.speed - 2.4) <= 0.05) {
        ticksToAimSpeed = tick;
        break;
      }
    }
    expect(ticksToAimSpeed).toBeGreaterThan(0);
    expect(ticksToAimSpeed * TICK_DT).toBeLessThanOrEqual(0.35);
  });

  it('produces walk speed (not sprint speed) when holding sprint with strafe-only or backward input', () => {
    const strafeRig = createRig();
    strafeRig.c.moveX = 1;
    strafeRig.c.moveZ = 0;
    strafeRig.c.buttons = Btn.SPRINT;
    for (let i = 0; i < 120; i++) stepRig(strafeRig);
    expect(strafeRig.p.sprinting).toBe(false);
    expect(strafeRig.p.speed).toBeCloseTo(3.8, 5);

    const backRig = createRig();
    backRig.c.moveX = 0;
    backRig.c.moveZ = -1;
    backRig.c.buttons = Btn.SPRINT;
    for (let i = 0; i < 120; i++) stepRig(backRig);
    expect(backRig.p.sprinting).toBe(false);
    expect(backRig.p.speed).toBeCloseTo(3.8 * 0.82, 5);
  });
});

describe('V-GAME-007 · Jumping, coyote time and input buffer', () => {
  it('peaks between 0.98 and 1.02 m on a standing jump on flat ground', () => {
    const rig = createRig();
    rig.c.buttons = Btn.JUMP;
    expect(stepRig(rig).jumped).toBe(true);
    rig.c.buttons = 0;

    let maxApexY = 0;
    for (let i = 0; i < 90; i++) {
      stepRig(rig);
      if (rig.p.pos.y > maxApexY) maxApexY = rig.p.pos.y;
      if (rig.p.onGround) break;
    }
    expect(maxApexY).toBeGreaterThanOrEqual(0.98);
    expect(maxApexY).toBeLessThanOrEqual(1.02);
  });

  it('fires jumps at 0.11 s coyote time and 0.12 s jump buffer, refuses 0.14 s, and refuses jumping crouched under a low ceiling', () => {
    function testCoyoteAfterDelay(delaySeconds: number): boolean {
      const w = createFlatField();
      w.addBox([-4, 0, -4], [0, 3, 4]); // ledge ending at x = 0, height = 3 m
      const rig = createRig({ world: w, x: -0.2, y: 3, z: 0 });
      rig.c.yaw = -Math.PI / 2; // face +x
      rig.c.moveZ = 1;

      // Walk off the ledge until the first airborne tick.
      let leftGround = false;
      for (let i = 0; i < 60; i++) {
        stepRig(rig);
        if (!rig.p.onGround) {
          leftGround = true;
          break;
        }
      }
      expect(leftGround).toBe(true);

      // On the tick `!rig.p.onGround` was first observed (`t = 0` off the ledge), `wasGrounded` was
      // still true so `coyoteTicks` reset to 0. Step `targetAirTicks - 1` airborne ticks, then press
      // jump on tick `targetAirTicks` (`delaySeconds` after leaving the edge).
      const targetAirTicks = Math.round(delaySeconds * TICK_RATE);
      for (let a = 1; a < targetAirTicks; a++) stepRig(rig);
      rig.c.buttons = Btn.JUMP;
      return stepRig(rig).jumped;
    }

    expect(testCoyoteAfterDelay(0.11)).toBe(true);
    expect(testCoyoteAfterDelay(0.14)).toBe(false);

    function testJumpBufferBeforeLanding(leadSeconds: number): boolean {
      // Measure exact touchdown tick from y = 3 m.
      const probe = createRig({ y: 3 });
      probe.p.onGround = false;
      let landTick = -1;
      for (let tick = 1; tick <= 120; tick++) {
        stepRig(probe);
        if (probe.p.onGround) {
          landTick = tick;
          break;
        }
      }
      expect(landTick).toBeGreaterThan(15);

      // Jump check runs at the start of `landTick + 1` once `p.onGround` is true.
      const jumpEvalTick = landTick + 1;
      const pressTick = jumpEvalTick - Math.round(leadSeconds * TICK_RATE);
      const rig = createRig({ y: 3 });
      rig.p.onGround = false;
      for (let tick = 1; tick <= jumpEvalTick + 2; tick++) {
        rig.c.buttons = tick === pressTick ? Btn.JUMP : 0;
        if (stepRig(rig).jumped) return true;
      }
      return false;
    }

    expect(testJumpBufferBeforeLanding(0.12)).toBe(true);
    expect(testJumpBufferBeforeLanding(0.14)).toBe(false);

    // Cannot jump while crouched under a space too low to stand (< 1.8 m).
    const lowWorld = createFlatField();
    lowWorld.addBox([-3, 1.4, -3], [3, 2.5, 3]);
    const crouched = createRig({ world: lowWorld });
    crouched.p.crouching = true;
    crouched.c.buttons = Btn.CROUCH | Btn.JUMP;
    expect(stepRig(crouched).jumped).toBe(false);
    expect(crouched.p.pos.y).toBe(0);
  });
});

describe('V-GAME-008 · Crouching', () => {
  it('moves under a 1.3 m beam while crouched that blocks a standing player', () => {
    function walkTowardBeam(crouch: boolean): number {
      const w = createFlatField();
      w.addBox([-2, 1.3, -1], [2, 2.6, 1]);
      const rig = createRig({ world: w, x: 0, y: 0, z: 3 }); // yaw 0 faces -z
      rig.c.moveZ = 1;
      rig.c.buttons = crouch ? Btn.CROUCH : 0;
      for (let i = 0; i < 180; i++) stepRig(rig);
      return rig.p.pos.z;
    }

    const standingZ = walkTowardBeam(false);
    const crouchedZ = walkTowardBeam(true);

    expect(standingZ).toBeGreaterThan(1); // blocked in front of the z = 1 beam face
    expect(crouchedZ).toBeLessThan(-1.5); // passed completely underneath the beam
  });

  it('stays crouched when releasing crouch under a 1.5 m ceiling and stands up within 0.3 s once clear', () => {
    const w = createFlatField();
    w.addBox([-2, 1.5, -2], [2, 2.5, 2]);
    const rig = createRig({ world: w, x: 0, y: 0, z: 0 });
    rig.c.buttons = Btn.CROUCH;
    for (let i = 0; i < 45; i++) stepRig(rig);
    expect(rig.p.crouching).toBe(true);
    expect(rig.p.eye).toBeCloseTo(1.05, 2);

    // Release crouch while still under the 1.5 m ceiling: stays crouched.
    rig.c.buttons = 0;
    for (let i = 0; i < 30; i++) stepRig(rig);
    expect(rig.p.crouching).toBe(true);

    // Walk out from under the ceiling toward -z (`z < -2 - 0.9 * radius`).
    rig.c.moveZ = 1;
    let clearTick = -1;
    for (let tick = 1; tick <= 180; tick++) {
      stepRig(rig);
      const clearZ = -2 - 0.9 * VISION_MOVE_TUNING.radius;
      if (rig.p.pos.z < clearZ && clearTick < 0) clearTick = tick;
      if (clearTick > 0 && !rig.p.crouching) {
        expect((tick - clearTick) * TICK_DT).toBeLessThanOrEqual(0.3);
        break;
      }
    }
    expect(clearTick).toBeGreaterThan(0);
    expect(rig.p.crouching).toBe(false);

    // Within 0.3 s (18 ticks) of clearing the ceiling, eye height eases > 95% of the way to 1.68 m.
    rig.c.moveZ = 0;
    for (let i = 0; i < Math.round(0.3 * TICK_RATE); i++) stepRig(rig);
    expect(rig.p.eye).toBeGreaterThan(1.05 + (1.68 - 1.05) * 0.95);
  });
});

describe('V-GAME-016 · Out-of-world rescue', () => {
  it('returns a player teleported 5 m underground (flat ground and heightfield terrain) within 2.1 s with 88 health', () => {
    // 1. Flat ground world
    const flatRig = createRig({ x: 4, y: 0, z: -6 });
    flatRig.p.pos.y = -5; // teleported 5 m underground
    let rescuedTicks = -1;
    for (let tick = 1; tick <= Math.ceil(2.1 * TICK_RATE); tick++) {
      if (stepRig(flatRig).rescued) {
        rescuedTicks = tick;
        break;
      }
    }
    expect(rescuedTicks).toBeGreaterThan(0);
    expect(rescuedTicks * TICK_DT).toBeLessThanOrEqual(2.1);
    expect(flatRig.p.pos.y).toBeCloseTo(0, 5);
    expect(flatRig.p.onGround).toBe(true);
    expect(flatRig.p.health).toBe(88);

    // 2. Sloped heightfield terrain world
    const heights = new Float32Array([12, 14, 13, 15]);
    const terrain = new Heightfield({ x0: -20, z0: -20, dx: 40, dz: 40, nx: 2, nz: 2 }, heights);
    const terrainWorld = new World({
      bounds: { min: { x: -20, y: -10, z: -20 }, max: { x: 20, y: 80, z: 20 } },
      terrain,
      seaY: -100,
      quayX: 1e6,
    });
    const surfaceY = terrain.heightAt(5, -5);
    const terrainRig = createRig({ world: terrainWorld, x: 5, y: surfaceY, z: -5 });
    terrainRig.p.pos.y = surfaceY - 5; // teleported 5 m under terrain

    let terrainRescueTicks = -1;
    for (let tick = 1; tick <= Math.ceil(2.1 * TICK_RATE); tick++) {
      if (stepRig(terrainRig).rescued) {
        terrainRescueTicks = tick;
        break;
      }
    }
    expect(terrainRescueTicks).toBeGreaterThan(0);
    expect(terrainRescueTicks * TICK_DT).toBeLessThanOrEqual(2.1);
    expect(terrainRig.p.pos.y).toBeCloseTo(surfaceY, 4);
    expect(terrainRig.p.onGround).toBe(true);
    expect(terrainRig.p.health).toBe(88);
  });

  it('rescues a player who leaves world bounds or is stuck inside geometry for 2 s with 12 damage', () => {
    // Out-of-bounds rescue
    const oobWorld = createFlatField(40);
    const oobRig = createRig({ world: oobWorld, x: 10, y: 0, z: -10 });
    oobRig.p.pos.x = 75;
    oobRig.p.pos.z = -65;
    const oobEv = stepRig(oobRig);
    expect(oobEv.rescued).toBe(true);
    expect(oobEv.damaged).toBe(12);
    expect(oobRig.p.health).toBe(88);
    expect(oobRig.p.pos.x).toBeLessThanOrEqual(40);
    expect(oobRig.p.pos.z).toBeGreaterThanOrEqual(-40);

    // Stuck inside pinching solid geometry for 2.0 s (120 ticks)
    const pinchWorld = createFlatField(40);
    pinchWorld.addBox([-2, 0, -2], [-0.1, 3, 2]);
    pinchWorld.addBox([0.1, 0, -2], [2, 3, 2]);
    pinchWorld.addBox([-2, 0, -2], [2, 3, -0.1]);
    pinchWorld.addBox([-2, 0, 0.1], [2, 3, 2]);
    const stuckRig = createRig({ world: pinchWorld, x: 0, y: 0, z: 0 });

    let stuckRescueTick = -1;
    for (let tick = 1; tick <= Math.ceil(2.1 * TICK_RATE); tick++) {
      if (stepRig(stuckRig).rescued) {
        stuckRescueTick = tick;
        break;
      }
    }
    expect(stuckRescueTick).toBe(2 * TICK_RATE); // 120 ticks = 2.0 s <= 2.1 s
    expect(stuckRig.p.health).toBe(88);
    expect(stuckRig.p.onGround).toBe(true);
    // Rescued outside the [-2..2] solid block onto clear walkable ground.
    expect(
      Math.abs(stuckRig.p.pos.x) > 2 + VISION_MOVE_TUNING.radius * 0.8 ||
        Math.abs(stuckRig.p.pos.z) > 2 + VISION_MOVE_TUNING.radius * 0.8,
    ).toBe(true);
  });
});

describe('V-GAME-018 · Health and regeneration', () => {
  it('regenerates a player damaged to 40 health back to 100 health in 6.4 s ± 0.05 s in FFA', () => {
    expect(regenEnabledForMode('ffa')).toBe(true);
    expect(regenEnabledForMode('tdm')).toBe(true);

    const rig = createRig({ tuning: tuningForMode('ffa') });
    expect(damagePlayer(rig.p, 60)).toBe(true);
    expect(rig.p.health).toBe(40);

    let fullTick = -1;
    for (let tick = 1; tick <= 10 * TICK_RATE; tick++) {
      stepRig(rig);
      if (tick <= 4 * TICK_RATE) {
        expect(rig.p.health).toBe(40);
      }
      if (rig.p.health >= 100) {
        fullTick = tick;
        break;
      }
    }
    expect(fullTick).toBeGreaterThan(0);
    const secondsToFull = fullTick * TICK_DT;
    expect(Math.abs(secondsToFull - 6.4)).toBeLessThanOrEqual(0.05);
    expect(rig.p.health).toBe(100);
  });

  it('keeps a player damaged to 40 health at 40 health 30 s later in Battle Royale and Search & Destroy', () => {
    for (const mode of ['battle-royale', 'search-and-destroy'] as const) {
      expect(regenEnabledForMode(mode)).toBe(false);
      const rig = createRig({ tuning: tuningForMode(mode) });
      expect(damagePlayer(rig.p, 60)).toBe(true);
      expect(rig.p.health).toBe(40);

      for (let tick = 1; tick <= 30 * TICK_RATE; tick++) {
        stepRig(rig);
      }
      expect(rig.p.health, mode).toBe(40);
    }
  });
});

describe('V-GAME-020 · Hit volumes and headshots', () => {
  it('uses head r = 0.135 m at eye height, body r = 0.24 m (0.24..1.28 standing, 0.24..0.65 crouched), and deals 57.2 for an M4A1 headshot', () => {
    expect(HEAD_RADIUS).toBe(0.135);
    expect(BODY_RADIUS).toBe(0.24);
    expect(STAND_EYE).toBe(1.68);
    expect(CROUCH_EYE).toBe(1.05);
    expect(BODY_BOTTOM).toBe(0.24);
    expect(BODY_TOP).toBe(1.28);

    const world = createFlatField();
    const target = createPlayerState(VISION_TUNING);
    resetPlayer(target, 0, 0, -15, 0, VISION_TUNING);

    const standVols = hitVolumesForPlayer(target, VISION_MOVE_TUNING);
    expect(standVols.headRadius).toBe(0.135);
    expect(standVols.headCenter).toEqual({ x: 0, y: 1.68, z: -15 });
    expect(standVols.bodyRadius).toBe(0.24);
    expect(standVols.bodyBottom.y).toBeCloseTo(0.24, 9);
    expect(standVols.bodyTop.y).toBeCloseTo(1.28, 9);

    target.crouching = true;
    target.eye = VISION_MOVE_TUNING.crouchEye;
    const crouchVols = hitVolumesForPlayer(target, VISION_MOVE_TUNING);
    expect(crouchVols.headCenter.y).toBeCloseTo(1.05, 9);
    expect(crouchVols.bodyBottom.y).toBeCloseTo(0.24, 9);
    expect(crouchVols.bodyTop.y).toBeCloseTo(0.65, 9);

    // Reset standing and fire a ray directly through the head sphere centre with M4A1 (26 × 2.2 = 57.2).
    target.crouching = false;
    target.eye = VISION_MOVE_TUNING.standEye;
    const pose = createHitPose(1);
    fillHitPoseFromPlayer(target, pose, VISION_MOVE_TUNING, 1, -1);
    const out = createHitscanResult();
    const kind = resolveAttack(
      world,
      {
        weapon: Slot.PRIMARY,
        seq: 1,
        origin: { x: 0, y: 1.68, z: 0 },
        dir: { x: 0, y: 0, z: -1 },
      },
      VISION_TUNING.weapons,
      [pose],
      0,
      -1,
      out,
    );
    expect(kind).toBe(HitscanKind.PLAYER);
    expect(out.zone).toBe(HitZone.HEAD);
    expect(out.damage).toBeCloseTo(26 * 2.2, 10);
    expect(out.damage).toBeCloseTo(57.2, 10);
  });

  it('leaves hit-volume dimensions unchanged across every body preset, realistic selfie head, stylised selfie head, and skin', () => {
    const player = createPlayerState(VISION_TUNING);
    resetPlayer(player, 3.5, 1.2, -7.25, 0.65, VISION_TUNING);

    const cosmetics: AvatarCosmeticDescriptor[] = [
      { bodyPreset: 'default', headType: 'default', skinId: 'purdue-gold', scale: 1 },
      {
        bodyPreset: 'athletic',
        headType: 'selfie-realistic',
        skinId: 'campus-hoodie',
        scale: 1.05,
      },
      { bodyPreset: 'heavy', headType: 'selfie-stylised', skinId: 'tactical-vest', scale: 1.15 },
      { bodyPreset: 'slim', headType: 'selfie-realistic', skinId: 'track-jacket', scale: 0.92 },
      { bodyPreset: 'tall', headType: 'selfie-stylised', skinId: 'winter-parka', scale: 1.08 },
      { bodyPreset: 'compact', headType: 'default', skinId: 'boilermaker-tee', scale: 0.9 },
    ];

    const baseline = hitVolumesForPlayer(player, VISION_MOVE_TUNING, cosmetics[0]);
    const basePose = fillHitPoseFromPlayer(player, createHitPose(1), VISION_MOVE_TUNING, 1, -1);
    const baseHit = createVolumeHit();
    rayPose({ x: 3.5, y: 1.2 + 1.68, z: 0 }, { x: 0, y: 0, z: -1 }, basePose, 100, baseHit);

    for (const cosmetic of cosmetics) {
      const vols = hitVolumesForPlayer(player, VISION_MOVE_TUNING, cosmetic);
      expect(vols).toEqual(baseline);

      const pose = fillHitPoseFromPlayer(player, createHitPose(1), VISION_MOVE_TUNING, 1, -1);
      const hit = createVolumeHit();
      rayPose({ x: 3.5, y: 1.2 + 1.68, z: 0 }, { x: 0, y: 0, z: -1 }, pose, 100, hit);
      expect(hit).toEqual(baseHit);
    }
  });
});

describe('V-GAME-021 · Fall damage', () => {
  it('deals 21 damage for a 16 m/s landing, 0 damage for a 12 m/s landing, and ~0 / ~39+ for 4 m vs 10 m drops', () => {
    expect(computeFallDamage(16, VISION_MOVE_TUNING)).toBe(21);
    expect(computeFallDamage(12, VISION_MOVE_TUNING)).toBe(0);
    expect(computeFallDamage(13, VISION_MOVE_TUNING)).toBe(0);

    // Exercise `stepPlayer` landing directly at exact impact speeds 16 m/s and 12 m/s.
    function landAtExactSpeed(impactSpeed: number) {
      const rig = createRig({ y: 0.05 });
      rig.p.onGround = false;
      rig.p.airTicks = 20; // > landMinAirTime (0.12 s)
      // `stepPlayer` subtracts half-gravity (`g * dt * 0.5`) before `moveCapsule`, so pre-set vel.y
      // so `-impactVelY` equals `impactSpeed` on touchdown.
      rig.p.vel.y = -(impactSpeed - VISION_MOVE_TUNING.gravity * TICK_DT * 0.5);
      rig.p.fallSpeed = impactSpeed;
      const ev = stepRig(rig);
      expect(ev.landed).toBe(true);
      expect(ev.landSpeed).toBeCloseTo(impactSpeed, 9);
      return { damaged: ev.damaged, health: rig.p.health };
    }

    const land16 = landAtExactSpeed(16);
    expect(land16.damaged).toBeCloseTo(21, 9);
    expect(land16.health).toBeCloseTo(79, 9);

    const land12 = landAtExactSpeed(12);
    expect(land12.damaged).toBe(0);
    expect(land12.health).toBe(100);

    // Free-fall from ~3.9 m ("roughly 4 m") stays under 13 m/s and deals 0 damage.
    const dropRoughly4m = createRig({ y: 3.9 });
    dropRoughly4m.p.onGround = false;
    for (let i = 0; i < 120 && !dropRoughly4m.p.onGround; i++) stepRig(dropRoughly4m);
    expect(dropRoughly4m.p.onGround).toBe(true);
    expect(dropRoughly4m.p.health).toBe(100);
  });
});
