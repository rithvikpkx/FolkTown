import { createWireCommand, quantizeCommand, SNAPSHOT_INTERVAL_TICKS } from '@folktown/shared/net';
import {
  Btn,
  createCommand,
  createHitscanResult,
  createMatchRules,
  createPlayerState,
  createStepEvents,
  createVolumeHit,
  createWorld,
  DEFAULT_TUNING,
  HEAD_RADIUS,
  type HitPose,
  HitscanKind,
  HitZone,
  headCenter,
  Rng,
  rayPose,
  resetPlayer,
  resolveAttack,
  stepPlayer,
  stepWeapon,
  TICK_RATE,
} from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import {
  createPoseBuffer,
  LAG_RING_TICKS,
  LagComp,
  MAX_REWIND_MS,
  MAX_REWIND_TICKS,
  type PoseSource,
} from '../src/lagcomp.ts';
import { silentLogger } from '../src/log.ts';
import { Room } from '../src/room.ts';
import { buildCollisionWorld } from '../src/world.ts';
import { FakeLink } from './helpers/fake-link.ts';
import { makeSyntheticBake } from './helpers/synthetic-bake.ts';

interface FakeSeat extends PoseSource {
  used: boolean;
  team: number | null;
  player: { pos: { x: number; y: number; z: number }; eye: number; yaw: number; alive: boolean };
}

function makeSeats(used = 16): FakeSeat[] {
  return Array.from({ length: 16 }, (_, i) => ({
    used: i < used,
    team: null,
    player: { pos: { x: 0, y: 0, z: 0 }, eye: 1.68, yaw: 0, alive: true },
  }));
}

/** Records ticks `from..to`, calling `move(tick)` before each record. */
function run(
  lc: LagComp,
  seats: FakeSeat[],
  from: number,
  to: number,
  move: (tick: number) => void,
) {
  for (let tick = from; tick <= to; tick++) {
    move(tick);
    lc.record(tick, seats);
  }
}

function seat(seats: FakeSeat[], slot: number): FakeSeat {
  return seats[slot] as FakeSeat;
}

function poseOf(out: HitPose[], n: number, slot: number): HitPose | undefined {
  for (let i = 0; i < n; i++) if ((out[i] as HitPose).id === slot) return out[i];
  return undefined;
}

/** The view tick `ms` before tick `now`. */
function msBefore(now: number, ms: number): number {
  return now - (ms * TICK_RATE) / 1000;
}

/**
 * A target crosses 10 m ahead of the attacker at 12 m/s and is straight ahead at `aheadTick`;
 * ticks 60 to 100 are recorded. The attacker attacks straight ahead at tick 101 from view tick
 * `view`. Returns the `HitZone` struck.
 */
function attackAhead(aheadTick: number, view: number): number {
  const lc = new LagComp();
  const seats = makeSeats(2);
  run(lc, seats, 60, 100, (t) => {
    seat(seats, 1).player.pos.x = (t - aheadTick) * 0.2;
    seat(seats, 1).player.pos.z = -10;
  });
  const out = createPoseBuffer();
  const n = lc.rewind(view, 101, 0, -1, seats, out);
  const pose = poseOf(out, n, 1) as HitPose;
  return rayPose({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, pose, 100, createVolumeHit());
}

describe('LagComp', () => {
  it('keeps 32 ticks and rewinds at most 21 (350 ms at 60 Hz)', () => {
    expect(LAG_RING_TICKS).toBe(32);
    expect(MAX_REWIND_TICKS).toBe(21);
  });

  it('rewinds nothing before the first record, and clears the whole buffer', () => {
    const lc = new LagComp();
    const out = createPoseBuffer();
    expect(lc.newestTick).toBe(-1);
    expect(lc.rewind(10, 11, 0, -1, makeSeats(), out)).toBe(0);
    expect(out.every((p) => !p.alive)).toBe(true);
  });

  it('rewinds to a whole snapshot tick exactly', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 90, 100, (t) => {
      seat(seats, 1).player.pos.x = t;
      seat(seats, 1).player.yaw = t * 0.01;
    });
    const out = createPoseBuffer();
    const n = lc.rewind(94, 101, 0, -1, seats, out);
    expect(n).toBe(1);
    const p = poseOf(out, n, 1) as HitPose;
    expect(p.x).toBe(94);
    expect(p.yaw).toBeCloseTo(0.94, 12);
    expect(p.alive).toBe(true);
  });

  it('blends the two snapshot ticks the client drew, not the odd tick between them', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    // x: 0 at tick 100, 3 at tick 101 (never sent), 2 at tick 102.
    const xs: Record<number, number> = { 99: 0, 100: 0, 101: 3, 102: 2 };
    run(lc, seats, 99, 102, (t) => {
      seat(seats, 1).player.pos.x = xs[t] ?? 0;
    });
    const out = createPoseBuffer();
    lc.rewind(101, 103, 0, -1, seats, out);
    expect((poseOf(out, 1, 1) as HitPose).x).toBeCloseTo(1, 12);
    // A quarter of the way from snapshot 100 to snapshot 102.
    lc.rewind(100.5, 103, 0, -1, seats, out);
    expect((poseOf(out, 1, 1) as HitPose).x).toBeCloseTo(0.5, 12);
  });

  it('blends the even ticks for an attacker in an odd slot too', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    // Slot 1 attacks slot 0. x: 0 at tick 100, 3 at tick 101 (never sent), 2 at tick 102.
    const xs: Record<number, number> = { 99: 0, 100: 0, 101: 3, 102: 2 };
    run(lc, seats, 99, 102, (t) => {
      seat(seats, 0).player.pos.x = xs[t] ?? 0;
    });
    const out = createPoseBuffer();
    lc.rewind(101, 103, 1, -1, seats, out);
    expect((poseOf(out, 1, 0) as HitPose).x).toBeCloseTo(1, 12);
    lc.rewind(100.5, 103, 1, -1, seats, out);
    expect((poseOf(out, 1, 0) as HitPose).x).toBeCloseTo(0.5, 12);
  });

  it('puts a target back where the attacker saw it 150 ms ago', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    // The target crosses 10 m in front of the attacker at 6 m/s; it was straight ahead at tick 92.
    run(lc, seats, 70, 100, (t) => {
      seat(seats, 1).player.pos.x = (t - 92) * 0.1;
      seat(seats, 1).player.pos.z = -10;
    });
    const out = createPoseBuffer();
    const n = lc.rewind(92, 101, 0, -1, seats, out);
    const rewound = poseOf(out, n, 1) as HitPose;
    expect(rewound.x).toBeCloseTo(0, 12);

    const origin = { x: 0, y: 1, z: 0 };
    const dir = { x: 0, y: 0, z: -1 };
    const hit = createVolumeHit();
    expect(rayPose(origin, dir, rewound, 100, hit)).toBe(HitZone.BODY);
    // Where the target is now (0.8 m further on), the same ray misses.
    const now = { ...rewound, x: seat(seats, 1).player.pos.x };
    expect(rayPose(origin, dir, now, 100, hit)).toBe(HitZone.NONE);
  });

  it('rewinds 300 ms in full: a target straight ahead then is hit', () => {
    const view = msBefore(101, 300);
    expect(view).toBe(83);
    expect(attackAhead(83, view)).toBe(HitZone.BODY);
    // Judged where the target is now (3.4 m on), the same attack misses.
    expect(attackAhead(83, 100)).toBe(HitZone.NONE);
  });

  it('stops a 400 ms rewind at 350 ms: a target straight ahead 400 ms ago is missed', () => {
    const view = msBefore(101, 400);
    expect(view).toBe(77);
    // 350 ms back (tick 80) the target was already 0.6 m past the aim.
    expect(attackAhead(77, view)).toBe(HitZone.NONE);
    expect(attackAhead(80, view)).toBe(HitZone.BODY);
  });

  it('treats view ticks older than 350 ms as 350 ms old', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    // Odd ticks are never in slot 0's snapshots: a rewind for attacker 0 that reads one is wrong.
    run(lc, seats, 1, 41, (t) => {
      seat(seats, 1).player.pos.x = t % 2 === 0 ? t : -1000;
    });
    const out = createPoseBuffer();
    // Stepping tick 42 (41 is the newest recorded), so the oldest view tick is 21. It blends
    // snapshot ticks 20 and 22: the ring still holds the snapshot before the oldest rewind.
    expect(lc.clampView(10, 42)).toBe(42 - MAX_REWIND_TICKS);
    lc.rewind(10, 42, 0, -1, seats, out);
    expect((poseOf(out, 1, 1) as HitPose).x).toBe(42 - MAX_REWIND_TICKS);
  });

  it('treats future and NaN view ticks as the newest tick', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 1, 40, (t) => {
      seat(seats, 1).player.pos.x = t;
    });
    const out = createPoseBuffer();
    for (const v of [41, 1e9, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(lc.clampView(v, 41)).toBe(40);
      lc.rewind(v, 41, 0, -1, seats, out);
      expect((poseOf(out, 1, 1) as HitPose).x).toBe(40);
    }
  });

  it('stays inside the ring after it wraps', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 1, 200, (t) => {
      seat(seats, 1).player.pos.x = t;
    });
    const out = createPoseBuffer();
    lc.rewind(150, 201, 0, -1, seats, out);
    expect((poseOf(out, 1, 1) as HitPose).x).toBe(201 - MAX_REWIND_TICKS);
    // Even with a stale `now`, nothing older than the ring is read: the oldest tick held is 169,
    // so attacker 0 gets its first snapshot tick after it, 170.
    lc.rewind(0, 10, 0, -1, seats, out);
    expect((poseOf(out, 1, 1) as HitPose).x).toBe(200 - LAG_RING_TICKS + 2);
    expect(lc.clampView(0, 150)).toBe(200 - LAG_RING_TICKS + 1);
  });

  it('starts from the first snapshot tick held while the ring is young', () => {
    const seats = makeSeats(2);
    const out = createPoseBuffer();
    const move = (t: number) => {
      seat(seats, 0).player.pos.x = t;
    };
    // Slot 1 attacks slot 0 in a room that recorded only ticks 10 to 15, so the view is clamped
    // to tick 10, a snapshot tick.
    const lc = new LagComp();
    run(lc, seats, 10, 15, move);
    expect(lc.rewind(0, 16, 1, -1, seats, out)).toBe(1);
    expect((poseOf(out, 1, 0) as HitPose).x).toBe(10);
    // Everyone drew the even ticks, so a ring from tick 11 starts at 12.
    const odd = new LagComp();
    run(odd, seats, 11, 15, move);
    odd.rewind(0, 16, 1, -1, seats, out);
    expect((poseOf(out, 1, 0) as HitPose).x).toBe(12);

    // A ring holding only tick 11 has no snapshot tick yet: tick 11 it is.
    const young = new LagComp();
    run(young, seats, 11, 11, move);
    expect(young.rewind(0, 12, 1, -1, seats, out)).toBe(1);
    expect((poseOf(out, 1, 0) as HitPose).x).toBe(11);
  });

  it('leaves out the attacker, empty seats and players out of play now', () => {
    const lc = new LagComp();
    const seats = makeSeats(5);
    run(lc, seats, 1, 10, () => {});
    seat(seats, 3).player.alive = false;
    const out = createPoseBuffer();
    const n = lc.rewind(8, 11, 2, -1, seats, out);
    const ids = out.slice(0, n).map((p) => p.id);
    expect(ids).toEqual([0, 1, 4]);
  });

  it('leaves out players who were out of play at the rewound tick', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 1, 10, (t) => {
      seat(seats, 1).player.alive = t > 6;
    });
    const out = createPoseBuffer();
    expect(lc.rewind(4, 11, 0, -1, seats, out)).toBe(0);
    expect(lc.rewind(8, 11, 0, -1, seats, out)).toBe(1);
  });

  it('takes the nearer tick when one end is out of play (a respawn)', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 1, 10, (t) => {
      seat(seats, 1).player.alive = t >= 6;
      seat(seats, 1).player.pos.x = t >= 6 ? 50 : 0;
    });
    const out = createPoseBuffer();
    // Snapshot 4 (out of play) to 6 (respawned at x 50).
    expect(lc.rewind(4.5, 11, 0, -1, seats, out)).toBe(0);
    expect(lc.rewind(5.5, 11, 0, -1, seats, out)).toBe(1);
    expect((poseOf(out, 1, 1) as HitPose).x).toBe(50);
  });

  it('does not blend across a jump: it takes the nearer tick', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 1, 10, (t) => {
      seat(seats, 1).player.pos.x = t >= 6 ? 20 : 0;
    });
    const out = createPoseBuffer();
    lc.rewind(4.5, 11, 0, -1, seats, out);
    expect((poseOf(out, 1, 1) as HitPose).x).toBe(0);
    lc.rewind(5.5, 11, 0, -1, seats, out);
    expect((poseOf(out, 1, 1) as HitPose).x).toBe(20);
  });

  it('leaves out teammates in tdm and keeps everyone in ffa', () => {
    const lc = new LagComp();
    const seats = makeSeats(4);
    for (let i = 0; i < 4; i++) seat(seats, i).team = i % 2;
    run(lc, seats, 1, 10, () => {});
    const out = createPoseBuffer();
    let n = lc.rewind(8, 11, 0, 0, seats, out);
    expect(out.slice(0, n).map((p) => [p.id, p.team])).toEqual([
      [1, 1],
      [3, 1],
    ]);
    n = lc.rewind(8, 11, 0, -1, seats, out);
    expect(out.slice(0, n).map((p) => p.id)).toEqual([1, 2, 3]);
  });

  it('blends yaw the short way round', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 1, 10, (t) => {
      seat(seats, 1).player.yaw = t <= 4 ? Math.PI - 0.1 : -Math.PI + 0.1;
    });
    const out = createPoseBuffer();
    lc.rewind(5, 11, 0, -1, seats, out);
    const yaw = (poseOf(out, 1, 1) as HitPose).yaw;
    expect(Math.abs(Math.cos(yaw) - -1)).toBeLessThan(1e-9);
  });

  it('blends the eye height (crouching)', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 1, 10, (t) => {
      seat(seats, 1).player.eye = t <= 4 ? 1.68 : 1.05;
    });
    const out = createPoseBuffer();
    lc.rewind(5, 11, 0, -1, seats, out);
    expect((poseOf(out, 1, 1) as HitPose).eye).toBeCloseTo((1.68 + 1.05) / 2, 12);
  });

  it('keeps the room’s eye heights in the poses it fills', () => {
    const lc = new LagComp();
    const seats = makeSeats(2);
    run(lc, seats, 1, 10, () => {
      seat(seats, 1).player.eye = 1.2;
    });
    const out = createPoseBuffer(1.5, 0.9);
    lc.rewind(8, 11, 0, -1, seats, out);
    expect(poseOf(out, 1, 1)).toMatchObject({ eye: 1.2, standEye: 1.5, crouchEye: 0.9 });
    // Unless given, the default tuning's.
    const { standEye, crouchEye } = DEFAULT_TUNING.move;
    expect(createPoseBuffer().every((p) => p.standEye === standEye && p.crouchEye === crouchEye));
  });

  it('clearSeat forgets one slot and reset forgets everything', () => {
    const lc = new LagComp();
    const seats = makeSeats(3);
    run(lc, seats, 1, 10, () => {});
    const out = createPoseBuffer();
    lc.clearSeat(1);
    let n = lc.rewind(8, 11, 0, -1, seats, out);
    expect(out.slice(0, n).map((p) => p.id)).toEqual([2]);
    // New records bring the slot back from then on.
    run(lc, seats, 11, 12, () => {});
    n = lc.rewind(12, 13, 0, -1, seats, out);
    expect(out.slice(0, n).map((p) => p.id)).toEqual([1, 2]);

    lc.reset();
    expect(lc.newestTick).toBe(-1);
    expect(lc.rewind(12, 13, 0, -1, seats, out)).toBe(0);
  });

  it('marks the unused tail of the buffer out of play', () => {
    const lc = new LagComp();
    const seats = makeSeats(16);
    run(lc, seats, 1, 10, () => {});
    const out = createPoseBuffer();
    expect(lc.rewind(8, 11, 5, -1, seats, out)).toBe(15);
    expect(out.slice(0, 15).every((p) => p.alive)).toBe(true);
    expect((out[15] as HitPose).alive).toBe(false);
    for (let i = 3; i < 16; i++) seat(seats, i).used = false;
    expect(lc.rewind(8, 11, 0, -1, seats, out)).toBe(2);
    expect(out.slice(2).every((p) => !p.alive)).toBe(true);
  });

  it('V-NET-025: hits >=99% of 1,000 shots at 150 ms RTT against a strafing target (with 2.2x rifle headshots) and caps 500 ms RTT at 21 ticks', () => {
    expect(MAX_REWIND_MS).toBe(350);
    expect(MAX_REWIND_TICKS).toBe(21);
    expect(HEAD_RADIUS).toBe(0.135);
    expect(DEFAULT_TUNING.weapons.headMultiplier).toBe(2.2);

    const world = createWorld({
      bounds: { min: { x: -100, y: -10, z: -100 }, max: { x: 100, y: 50, z: 100 } },
      quayX: 1e4,
    });
    const lc = new LagComp();
    const outPoses = createPoseBuffer();
    const unrewoundPoses = createPoseBuffer();
    const hit = createHitscanResult();
    const weaponRng = new Rng();

    const shooter = createPlayerState(DEFAULT_TUNING);
    const target = createPlayerState(DEFAULT_TUNING);
    resetPlayer(shooter, 0, 0, 0, 0, DEFAULT_TUNING);
    resetPlayer(target, 0, 0, -12, Math.PI, DEFAULT_TUNING);

    const shooterCmd = createCommand();
    const targetCmd = createCommand();
    const shooterEv = createStepEvents();
    const targetEv = createStepEvents();

    const seats: PoseSource[] = Array.from({ length: 16 }, (_, slot) => ({
      used: slot === 0 || slot === 1,
      team: null,
      player: slot === 0 ? shooter : target,
    }));

    // Client snapshot cache keyed by even server tick (quantised to 1/256 m as on the wire)
    const snapHistory = new Map<
      number,
      { x: number; y: number; z: number; eye: number; yaw: number }
    >();
    const headPt = { x: 0, y: 0, z: 0 };
    const interpPose = createPoseBuffer()[0] as HitPose;

    function clientRenderedTarget(renderTick: number): {
      x: number;
      y: number;
      z: number;
      eye: number;
      yaw: number;
    } {
      const a = Math.floor(renderTick / SNAPSHOT_INTERVAL_TICKS) * SNAPSHOT_INTERVAL_TICKS;
      const b = a + SNAPSHOT_INTERVAL_TICKS;
      const alpha = (renderTick - a) / SNAPSHOT_INTERVAL_TICKS;
      const sa = snapHistory.get(a);
      const sb = snapHistory.get(b);
      if (!sa || !sb) throw new Error(`Missing snapshot ${a} or ${b}`);
      return {
        x: sa.x + (sb.x - sa.x) * alpha,
        y: sa.y + (sb.y - sa.y) * alpha,
        z: sa.z + (sb.z - sa.z) * alpha,
        eye: sa.eye + (sb.eye - sa.eye) * alpha,
        yaw: sa.yaw + (sb.yaw - sa.yaw) * alpha,
      };
    }

    // 150 ms RTT + 67 ms client interpolation delay (V-NET-024/025) = 217 ms = 13.02 ticks
    const rtt150ViewLagTicks = ((150 + 67) * TICK_RATE) / 1000;
    // 500 ms RTT + 67 ms client interpolation delay = 567 ms = 34.02 ticks (> 21-tick cap)
    const rtt500ViewLagTicks = ((500 + 67) * TICK_RATE) / 1000;

    const totalShots = 1000;
    let rewoundHits = 0;
    let unrewoundHits = 0;
    let headshots = 0;
    let bodyshots = 0;
    let headshotDamageMismatch = 0;
    let clamp500Violations = 0;
    let shotsFired = 0;

    // Warm up 60 ticks so snapshot history and shooter ADS blend (0.18 s) settle completely
    let strafeDir = 1;
    for (let tick = 1; shotsFired < totalShots && tick <= 20_000; tick++) {
      // Reverse target strafe before reaching +-6 m so target weaves continuously across crosshair
      if (target.pos.x > 5.5) strafeDir = -1;
      else if (target.pos.x < -5.5) strafeDir = 1;

      targetCmd.seq = tick;
      targetCmd.moveX = strafeDir;
      targetCmd.moveZ = 0;
      targetCmd.yaw = 0;
      targetCmd.pitch = 0;
      targetCmd.buttons = tick % 240 >= 180 ? Btn.CROUCH : Btn.SPRINT;
      stepPlayer(world, target, targetCmd, DEFAULT_TUNING, targetEv);

      // Fire one rested ADS rifle shot every 14 ticks (~0.23 s) once history is warm
      const shouldFire = tick >= 60 && tick % 14 === 0;
      const aimHead = shotsFired % 2 === 0;

      shooterCmd.seq = tick;
      shooterCmd.moveX = 0;
      shooterCmd.moveZ = 0;
      shooterCmd.buttons = Btn.ADS;

      if (shouldFire) {
        const clientViewTick = tick - rtt150ViewLagTicks;
        const wireView = quantizeCommand({
          ...createWireCommand(),
          seq: tick,
          viewTick: clientViewTick,
        });
        const drawn = clientRenderedTarget(wireView.viewTick);

        let aimX = drawn.x;
        let aimY = drawn.y + 1.05;
        let aimZ = drawn.z;
        if (aimHead) {
          interpPose.x = drawn.x;
          interpPose.y = drawn.y;
          interpPose.z = drawn.z;
          interpPose.eye = drawn.eye;
          interpPose.yaw = drawn.yaw;
          headCenter(interpPose, headPt);
          aimX = headPt.x;
          aimY = headPt.y;
          aimZ = headPt.z;
        } else if (drawn.eye < 1.3) {
          aimY = drawn.y + 0.52;
        }

        const dx = aimX - shooter.pos.x;
        const dy = aimY - (shooter.pos.y + shooter.eye);
        const dz = aimZ - shooter.pos.z;
        const rawYaw = Math.atan2(-dx, -dz);
        const rawPitch = Math.atan2(dy, Math.hypot(dx, dz));

        const qCmd = quantizeCommand({
          seq: tick,
          moveX: 0,
          moveZ: 0,
          yaw: rawYaw,
          pitch: rawPitch,
          buttons: Btn.ADS | Btn.ATTACK,
          viewTick: clientViewTick,
        });
        shooterCmd.yaw = qCmd.yaw;
        shooterCmd.pitch = qCmd.pitch;
        shooterCmd.buttons = qCmd.buttons;
        shooterCmd.viewTick = qCmd.viewTick;
      }

      shooter.weapon.primaryAmmo = DEFAULT_TUNING.weapons.primary.magSize;
      shooter.weapon.springPitch = 0;
      shooter.weapon.springYaw = 0;
      shooter.weapon.viewPitch = 0;
      shooter.weapon.viewYaw = 0;
      shooter.weapon.bloom = 0;

      stepPlayer(world, shooter, shooterCmd, DEFAULT_TUNING, shooterEv);
      weaponRng.seed(42, 0, tick);
      stepWeapon(shooter, shooterCmd, DEFAULT_TUNING, weaponRng, shooterEv);

      if (shouldFire && shooterEv.attackCount > 0) {
        const attack = shooterEv.attacks[0];
        if (!attack) continue;
        shotsFired++;
        const nRewound = lc.rewind(shooterCmd.viewTick, tick, 0, -1, seats, outPoses);
        if (nRewound > 0) {
          const kind = resolveAttack(world, attack, DEFAULT_TUNING.weapons, outPoses, 0, -1, hit);
          if (kind === HitscanKind.PLAYER && hit.target === 1) {
            rewoundHits++;
            if (hit.zone === HitZone.HEAD) {
              headshots++;
              const expectedHeadDmg =
                DEFAULT_TUNING.weapons.primary.damage * DEFAULT_TUNING.weapons.headMultiplier;
              if (Math.abs(hit.damage - expectedHeadDmg) > 1e-9) headshotDamageMismatch++;
            } else {
              bodyshots++;
            }
          }
        }

        // Compare against un-rewound current server position (shows why lag comp is essential)
        const unPose = unrewoundPoses[0] as HitPose;
        unPose.id = 1;
        unPose.team = -1;
        unPose.alive = true;
        unPose.x = target.pos.x;
        unPose.y = target.pos.y;
        unPose.z = target.pos.z;
        unPose.eye = target.eye;
        unPose.yaw = target.yaw;
        for (let k = 1; k < unrewoundPoses.length; k++) {
          (unrewoundPoses[k] as HitPose).alive = false;
        }
        if (
          resolveAttack(world, attack, DEFAULT_TUNING.weapons, unrewoundPoses, 0, -1, hit) ===
          HitscanKind.PLAYER
        ) {
          unrewoundHits++;
        }

        // Verify 500 ms RTT shooter is strictly clamped to 21-tick (350 ms) rewind on every shot
        const clamped500 = lc.clampView(tick - rtt500ViewLagTicks, tick);
        if (clamped500 !== tick - MAX_REWIND_TICKS) {
          clamp500Violations++;
        }
      }

      lc.record(tick, seats);
      if (tick % SNAPSHOT_INTERVAL_TICKS === 0) {
        snapHistory.set(tick, {
          x: Math.round(target.pos.x * 256) / 256,
          y: Math.round(target.pos.y * 256) / 256,
          z: Math.round(target.pos.z * 256) / 256,
          eye: target.eye,
          yaw: target.yaw,
        });
        const pruneBefore = tick - 64;
        snapHistory.delete(pruneBefore);
      }
    }

    expect(shotsFired).toBe(1000);
    expect(rewoundHits).toBeGreaterThanOrEqual(990); // >= 99% of 1,000 shots
    expect(unrewoundHits).toBeLessThan(250); // without rewind, fast strafing misses most shots
    expect(headshots).toBeGreaterThan(450);
    expect(bodyshots).toBeGreaterThan(450);
    expect(headshotDamageMismatch).toBe(0);
    expect(clamp500Violations).toBe(0);
  });

  it('V-NET-025: allows two players firing lethal shots in the same tick to eliminate each other (mutual trade)', () => {
    const bake = makeSyntheticBake();
    const collisionWorld = buildCollisionWorld(bake.gz, bake.metaText);
    const rules = {
      ...createMatchRules(),
      warmup: 0,
      protection: 0,
      respawnDelay: 5,
      ffaScoreLimit: 10,
    };
    const room = new Room(
      {
        code: 'TRADE2',
        isPrivate: true,
        botFill: 0,
        seed: 77,
        now: () => 0,
        log: silentLogger,
        mode: 'ffa',
      },
      { world: collisionWorld, rules },
    );

    const slotA = room.join(new FakeLink(), { name: 'Alpha', token: 'resume-token-alpha-0001' });
    const slotB = room.join(new FakeLink(), { name: 'Bravo', token: 'resume-token-bravo-0002' });

    // Step once to spawn both players into live play, then place face-to-face at 50 HP
    room.step();
    const pA = room.player(slotA) as ReturnType<typeof createPlayerState> | null;
    const pB = room.player(slotB) as ReturnType<typeof createPlayerState> | null;
    expect(pA).not.toBeNull();
    expect(pB).not.toBeNull();
    if (!pA || !pB) throw new Error('Expected two spawned players');

    pA.pos.x = 0;
    pA.pos.y = 0;
    pA.pos.z = 0;
    pA.yaw = 0; // facing -z (toward Bravo)
    pA.health = 50;

    pB.pos.x = 0;
    pB.pos.y = 0;
    pB.pos.z = -8;
    pB.yaw = Math.PI; // facing +z (toward Alpha)
    pB.health = 50;

    // Record several ticks of stationary poses into room's LagComp and settle ADS
    for (let s = 1; s <= 12; s++) {
      const aCmd = quantizeCommand({
        seq: s,
        moveX: 0,
        moveZ: 0,
        yaw: 0,
        pitch: 0,
        buttons: Btn.ADS,
        viewTick: room.tick,
      });
      const bCmd = quantizeCommand({
        seq: s,
        moveX: 0,
        moveZ: 0,
        yaw: Math.PI,
        pitch: 0,
        buttons: Btn.ADS,
        viewTick: room.tick,
      });
      room.commands(slotA, [aCmd], 1);
      room.commands(slotB, [bCmd], 1);
      room.step();
    }

    expect(pA.alive).toBe(true);
    expect(pB.alive).toBe(true);

    // Compute exact headshot pitch (26 * 2.2 = 57.2 >= 50 HP -> instant lethal one-shot!)
    const poseA = createPoseBuffer()[0] as HitPose;
    const poseB = createPoseBuffer()[1] as HitPose;
    poseA.x = pA.pos.x;
    poseA.y = pA.pos.y;
    poseA.z = pA.pos.z;
    poseA.eye = pA.eye;
    poseA.yaw = pA.yaw;
    poseB.x = pB.pos.x;
    poseB.y = pB.pos.y;
    poseB.z = pB.pos.z;
    poseB.eye = pB.eye;
    poseB.yaw = pB.yaw;

    const headA = { x: 0, y: 0, z: 0 };
    const headB = { x: 0, y: 0, z: 0 };
    headCenter(poseA, headA);
    headCenter(poseB, headB);

    const pitchA = Math.atan2(
      headB.y - (pA.pos.y + pA.eye),
      Math.hypot(headB.x - pA.pos.x, headB.z - pA.pos.z),
    );
    const pitchB = Math.atan2(
      headA.y - (pB.pos.y + pB.eye),
      Math.hypot(headA.x - pB.pos.x, headA.z - pB.pos.z),
    );

    const shotSeq = 13;
    const shotA = quantizeCommand({
      seq: shotSeq,
      moveX: 0,
      moveZ: 0,
      yaw: 0,
      pitch: pitchA,
      buttons: Btn.ADS | Btn.ATTACK,
      viewTick: room.tick,
    });
    const shotB = quantizeCommand({
      seq: shotSeq,
      moveX: 0,
      moveZ: 0,
      yaw: Math.PI,
      pitch: pitchB,
      buttons: Btn.ADS | Btn.ATTACK,
      viewTick: room.tick,
    });

    room.commands(slotA, [shotA], 1);
    room.commands(slotB, [shotB], 1);
    room.step();

    // Both lethal shots resolved in the exact same tick -> mutual elimination!
    expect(pA.alive).toBe(false);
    expect(pB.alive).toBe(false);
    expect(room.match.seats[slotA]?.eliminations).toBe(1);
    expect(room.match.seats[slotB]?.eliminations).toBe(1);
    expect(room.match.seats[slotA]?.timesEliminated).toBe(1);
    expect(room.match.seats[slotB]?.timesEliminated).toBe(1);
  });
});
