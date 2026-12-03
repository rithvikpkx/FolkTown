import {
  createVolumeHit,
  DEFAULT_TUNING,
  type HitPose,
  HitZone,
  rayPose,
  TICK_RATE,
} from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import {
  createPoseBuffer,
  LAG_RING_TICKS,
  LagComp,
  MAX_REWIND_TICKS,
  type PoseSource,
  snapshotPhase,
} from '../src/lagcomp.ts';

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

  it('blends an odd slot’s own snapshot ticks, which are the odd ones', () => {
    expect([0, 1, 2, 14, 15].map((s) => snapshotPhase(s, true))).toEqual([0, 1, 0, 0, 1]);
    const lc = new LagComp(true);
    const seats = makeSeats(2);
    // Slot 1 attacks slot 0. x: 0 at tick 101, 3 at tick 102 (never sent to slot 1), 2 at 103.
    const xs: Record<number, number> = { 100: 0, 101: 0, 102: 3, 103: 2 };
    run(lc, seats, 100, 103, (t) => {
      seat(seats, 0).player.pos.x = xs[t] ?? 0;
    });
    const out = createPoseBuffer();
    lc.rewind(102, 104, 1, -1, seats, out);
    expect((poseOf(out, 1, 0) as HitPose).x).toBeCloseTo(1, 12);
    // A quarter of the way from snapshot 101 to snapshot 103.
    lc.rewind(101.5, 104, 1, -1, seats, out);
    expect((poseOf(out, 1, 0) as HitPose).x).toBeCloseTo(0.5, 12);
    lc.rewind(103, 104, 1, -1, seats, out);
    expect((poseOf(out, 1, 0) as HitPose).x).toBeCloseTo(2, 12);
  });

  it('with the stagger off, blends the even ticks for every attacker, as before', () => {
    expect([0, 1, 2, 14, 15].map((s) => snapshotPhase(s, false))).toEqual([0, 0, 0, 0, 0]);
    const lc = new LagComp();
    expect(lc.stagger).toBe(false);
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

  it("uses the attacker's own snapshot ticks while the ring is young", () => {
    const seats = makeSeats(2);
    const out = createPoseBuffer();
    const move = (t: number) => {
      seat(seats, 0).player.pos.x = t;
    };
    // Slot 1 attacks slot 0 in a room that recorded only ticks 10 to 15, so the view is clamped
    // to tick 10. With the stagger on, slot 1 drew the odd ticks: its first one, 11.
    for (const stagger of [true, false]) {
      const lc = new LagComp(stagger);
      run(lc, seats, 10, 15, move);
      expect(lc.rewind(0, 16, 1, -1, seats, out)).toBe(1);
      expect((poseOf(out, 1, 0) as HitPose).x).toBe(stagger ? 11 : 10);
    }
    // With the stagger off everyone drew the even ticks, so a ring from tick 11 starts at 12.
    const off = new LagComp(false);
    run(off, seats, 11, 15, move);
    off.rewind(0, 16, 1, -1, seats, out);
    expect((poseOf(out, 1, 0) as HitPose).x).toBe(12);

    // A ring holding only tick 10 has none of slot 1's ticks yet: tick 10 it is.
    const young = new LagComp(true);
    run(young, seats, 10, 10, move);
    expect(young.rewind(0, 11, 1, -1, seats, out)).toBe(1);
    expect((poseOf(out, 1, 0) as HitPose).x).toBe(10);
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
});
