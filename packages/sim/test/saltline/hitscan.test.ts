import { describe, expect, it } from 'vitest';
import {
  BODY_RADIUS,
  bodySegment,
  createHitPose,
  HEAD_RADIUS,
  type HitPose,
  HitZone,
  headCenter,
  raySphere,
  STAND_EYE,
} from '../../src/saltline/hitbox.ts';
import {
  createHitscanResult,
  HitscanKind,
  type HitscanResult,
  type HitscanWorld,
  hitscan,
  resolveAttack,
} from '../../src/saltline/hitscan.ts';
import { Rng } from '../../src/saltline/rng.ts';
import { createPlayerState, createStepEvents } from '../../src/saltline/state.ts';
import { DEFAULT_TUNING } from '../../src/saltline/tuning.ts';
import { Btn, createCommand, type Vec3 } from '../../src/saltline/types.ts';
import {
  type AttackEvent,
  createWeaponTuning,
  DEFAULT_WEAPON_TUNING,
  Slot,
  stepWeapon,
} from '../../src/saltline/weapons.ts';
import { createWorld, type RayHit, type World } from '../../src/saltline/world.ts';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const FWD = v(0, 0, -1);
const BACK = v(0, 0, 1);
/** The attacker's eye, standing at the origin. */
const EYE = v(0, STAND_EYE, 0);
const SHOOTER = 0;
const FFA = -1;

function unit(x: number, y: number, z: number): Vec3 {
  const l = Math.hypot(x, y, z);
  return v(x / l, y / l, z / l);
}

/** Flat ground at y 0 everywhere, nothing else. */
function openWorld(): World {
  return createWorld({ quayX: 1e9, bounds: { min: v(-500, -10, -500), max: v(500, 100, 500) } });
}

/** A wall 1 m thick across the line of fire, its near face 5 m ahead of the origin. */
function walledWorld(opts: { surface?: string; playerOnly?: boolean; bulletOnly?: boolean } = {}) {
  const world = openWorld();
  world.addBox([-2, 0, -6], [2, 3, -5], { surface: 'brick', ...opts });
  return world;
}

/** Player `id` standing with its feet at (x, 0, z), facing -z. */
function pose(id: number, x: number, z: number, edit?: (p: HitPose) => void): HitPose {
  const p = createHitPose(id);
  p.x = x;
  p.z = z;
  edit?.(p);
  return p;
}

function attackEvent(weapon: number, origin: Vec3, dir: Vec3): AttackEvent {
  return { weapon, seq: 7, origin, dir };
}

function expectVec(actual: Vec3, expected: Vec3, digits = 12): void {
  expect(actual.x).toBeCloseTo(expected.x, digits);
  expect(actual.y).toBeCloseTo(expected.y, digits);
  expect(actual.z).toBeCloseTo(expected.z, digits);
}

/** The player fields of a result, for comparing a whole outcome at once. */
function summary(out: HitscanResult): unknown {
  return { kind: out.kind, target: out.target, zone: out.zone, surface: out.surface };
}

function nearestOnSegment(p: Vec3, a: Vec3, b: Vec3): Vec3 {
  const bx = b.x - a.x;
  const by = b.y - a.y;
  const bz = b.z - a.z;
  const s =
    ((p.x - a.x) * bx + (p.y - a.y) * by + (p.z - a.z) * bz) / (bx * bx + by * by + bz * bz);
  const c = Math.min(Math.max(s, 0), 1);
  return v(a.x + bx * c, a.y + by * c, a.z + bz * c);
}

describe('hitscan', () => {
  it('hits the head sphere at eye height: where, how far, the outward normal, no damage yet', () => {
    const out = createHitscanResult();
    const kind = hitscan(openWorld(), EYE, FWD, 300, [pose(1, 0, -10)], SHOOTER, FFA, out);
    expect(kind).toBe(HitscanKind.PLAYER);
    expect(out.kind).toBe(HitscanKind.PLAYER);
    expect(out.target).toBe(1);
    expect(out.zone).toBe(HitZone.HEAD);
    expect(out.dist).toBeCloseTo(10 - HEAD_RADIUS, 12);
    expectVec(out.point, v(0, STAND_EYE, -(10 - HEAD_RADIUS)));
    expectVec(out.normal, BACK);
    expect(out.surface).toBe('');
    expect(out.damage).toBe(0);
  });

  it('hits the body capsule below the head; the point lies on it and the normal points out', () => {
    const target = pose(1, 0, -10);
    const out = createHitscanResult();
    const origin = v(0, 1, 0);
    expect(hitscan(openWorld(), origin, FWD, 300, [target], SHOOTER, FFA, out)).toBe(
      HitscanKind.PLAYER,
    );
    expect(out.zone).toBe(HitZone.BODY);
    // The capsule's top leans 4 cm away along -z, so it is struck a little past 10 - r.
    expect(out.dist).toBeGreaterThan(10 - BODY_RADIUS);
    expect(out.dist).toBeLessThan(10 - BODY_RADIUS + 0.04);
    expectVec(out.point, v(0, 1, -out.dist));
    const a = v(0, 0, 0);
    const b = v(0, 0, 0);
    bodySegment(target, a, b);
    const c = nearestOnSegment(out.point, a, b);
    const n = v(out.point.x - c.x, out.point.y - c.y, out.point.z - c.z);
    expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(BODY_RADIUS, 9);
    expectVec(out.normal, unit(n.x, n.y, n.z), 9);
    expect(out.normal.z).toBeGreaterThan(0.99);
  });

  it('a wall in front stops the attack and reports its surface, point and normal', () => {
    const out = createHitscanResult();
    const kind = hitscan(walledWorld(), EYE, FWD, 300, [pose(1, 0, -10)], SHOOTER, FFA, out);
    expect(kind).toBe(HitscanKind.WORLD);
    expect(out.dist).toBe(5);
    expectVec(out.point, v(0, STAND_EYE, -5));
    expectVec(out.normal, BACK);
    expect(summary(out)).toEqual({
      kind: HitscanKind.WORLD,
      target: -1,
      zone: HitZone.NONE,
      surface: 'brick',
    });
    expect(out.damage).toBe(0);
  });

  it('hits a player in front of the wall', () => {
    const out = createHitscanResult();
    hitscan(walledWorld(), EYE, FWD, 300, [pose(1, 0, -4)], SHOOTER, FFA, out);
    expect(summary(out)).toEqual({
      kind: HitscanKind.PLAYER,
      target: 1,
      zone: HitZone.HEAD,
      surface: '',
    });
    expect(out.dist).toBeCloseTo(4 - HEAD_RADIUS, 12);
  });

  it('the nearer of a wall and a player wins, a head poking out of the wall included', () => {
    const world = walledWorld();
    const out = createHitscanResult();
    // Head centre 10 cm inside the wall: its front is 3.5 cm proud of the face.
    hitscan(world, EYE, FWD, 300, [pose(1, 0, -5.1)], SHOOTER, FFA, out);
    expect(out.kind).toBe(HitscanKind.PLAYER);
    expect(out.dist).toBeCloseTo(5.1 - HEAD_RADIUS, 12);
    // 20 cm inside: the face is nearer.
    hitscan(world, EYE, FWD, 300, [pose(1, 0, -5.2)], SHOOTER, FFA, out);
    expect(out.kind).toBe(HitscanKind.WORLD);
    expect(out.dist).toBe(5);
  });

  it('a player exactly at the wall distance wins over the wall', () => {
    const target = pose(1, 0, -10);
    const t = raySphere(EYE, FWD, headCenter(target, v(0, 0, 0)), HEAD_RADIUS, 300);
    expect(t).toBeGreaterThan(0);
    const world: HitscanWorld = {
      raycast(origin, dir, maxDist, out) {
        out.dist = t;
        out.point.x = origin.x + dir.x * t;
        out.point.y = origin.y + dir.y * t;
        out.point.z = origin.z + dir.z * t;
        out.normal.x = 0;
        out.normal.y = 0;
        out.normal.z = 1;
        out.surface = 'glass';
        return t <= maxDist ? out : null;
      },
    };
    const out = createHitscanResult();
    expect(hitscan(world, EYE, FWD, 300, [target], SHOOTER, FFA, out)).toBe(HitscanKind.PLAYER);
    expect(out.dist).toBe(t);
    expect(out.target).toBe(1);
  });

  it('reaches as far as the range and no farther', () => {
    const world = openWorld();
    const out = createHitscanResult();
    // Head front at 119.865 m: within a 120 m range.
    hitscan(world, EYE, FWD, 120, [pose(1, 0, -120)], SHOOTER, FFA, out);
    expect(out.kind).toBe(HitscanKind.PLAYER);
    // Head front at 120.865 m: out of range.
    hitscan(world, EYE, FWD, 120, [pose(1, 0, -121)], SHOOTER, FFA, out);
    expect(out.kind).toBe(HitscanKind.NONE);
    expect(out.dist).toBe(120);
  });

  it('a miss ends at the range: the point is where a tracer stops, the normal faces back', () => {
    const out = createHitscanResult();
    const dir = unit(1, 0.2, -2);
    const origin = v(3, 1.5, -4);
    expect(hitscan(openWorld(), origin, dir, 300, [], SHOOTER, FFA, out)).toBe(HitscanKind.NONE);
    expect(out.dist).toBe(300);
    expectVec(out.point, v(origin.x + dir.x * 300, origin.y + dir.y * 300, origin.z + dir.z * 300));
    expectVec(out.normal, v(-dir.x, -dir.y, -dir.z));
    expect(summary(out)).toEqual({
      kind: HitscanKind.NONE,
      target: -1,
      zone: HitZone.NONE,
      surface: '',
    });
    expect(out.damage).toBe(0);
  });

  it('aiming down hits the ground', () => {
    const out = createHitscanResult();
    const dir = unit(0, -1, -1);
    expect(hitscan(openWorld(), EYE, dir, 300, [], SHOOTER, FFA, out)).toBe(HitscanKind.WORLD);
    expect(out.dist).toBeCloseTo(STAND_EYE * Math.SQRT2, 12);
    expectVec(out.point, v(0, 0, -STAND_EYE));
    expectVec(out.normal, v(0, 1, 0));
    expect(out.surface).toBe('concrete');
  });

  it('attacks pass through player-only boxes but not attack-only ones', () => {
    const out = createHitscanResult();
    const target = [pose(1, 0, -10)];
    hitscan(walledWorld({ playerOnly: true }), EYE, FWD, 300, target, SHOOTER, FFA, out);
    expect(out.kind).toBe(HitscanKind.PLAYER);
    hitscan(walledWorld({ bulletOnly: true }), EYE, FWD, 300, target, SHOOTER, FFA, out);
    expect(out.kind).toBe(HitscanKind.WORLD);
  });

  it('the nearest player wins whatever the order; at equal distance the earlier pose', () => {
    const world = openWorld();
    const out = createHitscanResult();
    const far = pose(1, 0, -20);
    const near = pose(2, 0, -10);
    hitscan(world, EYE, FWD, 300, [far, near], SHOOTER, FFA, out);
    expect(out.target).toBe(2);
    hitscan(world, EYE, FWD, 300, [near, far], SHOOTER, FFA, out);
    expect(out.target).toBe(2);
    const a = pose(3, 0, -10);
    const b = pose(4, 0, -10);
    hitscan(world, EYE, FWD, 300, [a, b], SHOOTER, FFA, out);
    expect(out.target).toBe(3);
    hitscan(world, EYE, FWD, 300, [b, a], SHOOTER, FFA, out);
    expect(out.target).toBe(4);
  });

  it("skips the attacker's own volumes, which would otherwise be struck at distance 0", () => {
    const world = openWorld();
    const out = createHitscanResult();
    const poses = [pose(SHOOTER, 0, 0), pose(1, 0, -10)];
    hitscan(world, EYE, FWD, 300, poses, SHOOTER, FFA, out);
    expect(out.target).toBe(1);
    hitscan(world, EYE, FWD, 300, poses, 9, FFA, out);
    expect(summary(out)).toEqual({
      kind: HitscanKind.PLAYER,
      target: SHOOTER,
      zone: HitZone.HEAD,
      surface: '',
    });
    expect(out.dist).toBe(0);
    expectVec(out.point, EYE);
    // Struck from the volume's centre: no outward direction, so it faces back along the ray.
    expectVec(out.normal, BACK);
  });

  it('in a team match skips teammates, who do not block either; team -1 hits everyone', () => {
    const world = openWorld();
    const out = createHitscanResult();
    const mate = pose(1, 0, -5, (p) => {
      p.team = 1;
    });
    const rival = pose(2, 0, -10, (p) => {
      p.team = 0;
    });
    hitscan(world, EYE, FWD, 300, [mate, rival], SHOOTER, 1, out);
    expect(out.target).toBe(2);
    hitscan(world, EYE, FWD, 300, [mate, rival], SHOOTER, 0, out);
    expect(out.target).toBe(1);
    hitscan(world, EYE, FWD, 300, [rival], SHOOTER, 0, out);
    expect(out.kind).toBe(HitscanKind.NONE);
    // Free-for-all: everyone is on team -1 and nobody is skipped for it.
    mate.team = FFA;
    hitscan(world, EYE, FWD, 300, [mate, rival], SHOOTER, FFA, out);
    expect(out.target).toBe(1);
  });

  it('skips players out of play', () => {
    const out = createHitscanResult();
    const gone = pose(1, 0, -5, (p) => {
      p.alive = false;
    });
    hitscan(openWorld(), EYE, FWD, 300, [gone, pose(2, 0, -10)], SHOOTER, FFA, out);
    expect(out.target).toBe(2);
    hitscan(openWorld(), EYE, FWD, 300, [gone], SHOOTER, FFA, out);
    expect(out.kind).toBe(HitscanKind.NONE);
  });

  it('reuses the result: a later wall hit or miss clears the player fields', () => {
    const world = walledWorld();
    const out = createHitscanResult();
    resolveAttack(
      world,
      attackEvent(Slot.PRIMARY, EYE, FWD),
      DEFAULT_WEAPON_TUNING,
      [pose(1, 0, -3)],
      SHOOTER,
      FFA,
      out,
    );
    expect(out.damage).toBeGreaterThan(0);
    hitscan(world, EYE, FWD, 300, [], SHOOTER, FFA, out);
    expect(summary(out)).toEqual({
      kind: HitscanKind.WORLD,
      target: -1,
      zone: HitZone.NONE,
      surface: 'brick',
    });
    expect(out.damage).toBe(0);
    hitscan(world, EYE, BACK, 300, [], SHOOTER, FFA, out);
    expect(summary(out)).toEqual({
      kind: HitscanKind.NONE,
      target: -1,
      zone: HitZone.NONE,
      surface: '',
    });
    hitscan(world, EYE, FWD, 300, [pose(1, 0, -3)], SHOOTER, FFA, out);
    expect(out.surface).toBe('');
    expect(out.damage).toBe(0);
  });

  it('asks the world for hits up to the range only', () => {
    const asked: number[] = [];
    const world: HitscanWorld = {
      raycast(_origin: Vec3, _dir: Vec3, maxDist: number, _out: RayHit): RayHit | null {
        asked.push(maxDist);
        return null;
      },
    };
    const out = createHitscanResult();
    hitscan(world, EYE, FWD, 42, [], SHOOTER, FFA, out);
    expect(asked).toEqual([42]);
    expect(out.dist).toBe(42);
  });
});

describe('resolveAttack', () => {
  const world = openWorld();
  const head = (weapon: number): HitscanResult => {
    const out = createHitscanResult();
    resolveAttack(
      world,
      attackEvent(weapon, EYE, FWD),
      DEFAULT_WEAPON_TUNING,
      [pose(1, 0, -10)],
      SHOOTER,
      FFA,
      out,
    );
    return out;
  };
  const body = (weapon: number): HitscanResult => {
    const out = createHitscanResult();
    resolveAttack(
      world,
      attackEvent(weapon, v(0, 1, 0), FWD),
      DEFAULT_WEAPON_TUNING,
      [pose(1, 0, -10)],
      SHOOTER,
      FFA,
      out,
    );
    return out;
  };

  it("deals the weapon's damage, times 2.2 on the head", () => {
    expect(DEFAULT_WEAPON_TUNING.headMultiplier).toBe(2.2);
    expect(body(Slot.PRIMARY).zone).toBe(HitZone.BODY);
    expect(body(Slot.PRIMARY).damage).toBe(26);
    expect(head(Slot.PRIMARY).zone).toBe(HitZone.HEAD);
    expect(head(Slot.PRIMARY).damage).toBeCloseTo(57.2, 12);
    expect(body(Slot.SIDEARM).damage).toBe(34);
    expect(head(Slot.SIDEARM).damage).toBeCloseTo(74.8, 12);
  });

  it("uses the weapon's range: 300 m for the primary, 120 m for the sidearm", () => {
    const out = createHitscanResult();
    const target = [pose(1, 0, -150)];
    expect(
      resolveAttack(
        world,
        attackEvent(Slot.PRIMARY, EYE, FWD),
        DEFAULT_WEAPON_TUNING,
        target,
        SHOOTER,
        FFA,
        out,
      ),
    ).toBe(HitscanKind.PLAYER);
    expect(out.damage).toBeCloseTo(57.2, 12);
    expect(
      resolveAttack(
        world,
        attackEvent(Slot.SIDEARM, EYE, FWD),
        DEFAULT_WEAPON_TUNING,
        target,
        SHOOTER,
        FFA,
        out,
      ),
    ).toBe(HitscanKind.NONE);
    expect(out.dist).toBe(120);
    expectVec(out.point, v(0, STAND_EYE, -120));
    expect(out.damage).toBe(0);
    const edge = [pose(1, 0, -300)];
    expect(
      resolveAttack(
        world,
        attackEvent(Slot.PRIMARY, EYE, FWD),
        DEFAULT_WEAPON_TUNING,
        edge,
        SHOOTER,
        FFA,
        out,
      ),
    ).toBe(HitscanKind.PLAYER);
    const beyond = [pose(1, 0, -300.2)];
    expect(
      resolveAttack(
        world,
        attackEvent(Slot.PRIMARY, EYE, FWD),
        DEFAULT_WEAPON_TUNING,
        beyond,
        SHOOTER,
        FFA,
        out,
      ),
    ).toBe(HitscanKind.NONE);
  });

  it('takes the head multiplier and damage from the tuning', () => {
    const t = createWeaponTuning();
    t.headMultiplier = 3;
    t.primary.damage = 10;
    const out = createHitscanResult();
    resolveAttack(
      world,
      attackEvent(Slot.PRIMARY, EYE, FWD),
      t,
      [pose(1, 0, -10)],
      SHOOTER,
      FFA,
      out,
    );
    expect(out.damage).toBe(30);
  });

  it('deals nothing on a wall hit or a miss', () => {
    const out = createHitscanResult();
    expect(
      resolveAttack(
        walledWorld(),
        attackEvent(Slot.PRIMARY, EYE, FWD),
        DEFAULT_WEAPON_TUNING,
        [pose(1, 0, -10)],
        SHOOTER,
        FFA,
        out,
      ),
    ).toBe(HitscanKind.WORLD);
    expect(out.damage).toBe(0);
    expect(
      resolveAttack(
        world,
        attackEvent(Slot.PRIMARY, EYE, BACK),
        DEFAULT_WEAPON_TUNING,
        [pose(1, 0, -10)],
        SHOOTER,
        FFA,
        out,
      ),
    ).toBe(HitscanKind.NONE);
    expect(out.damage).toBe(0);
  });

  it('resolves the attacks stepWeapon produces', () => {
    const p = createPlayerState(DEFAULT_TUNING);
    const ev = createStepEvents();
    const c = createCommand();
    c.seq = 1;
    c.buttons = Btn.ATTACK;
    stepWeapon(p, c, DEFAULT_TUNING, new Rng().seed(0xc0ffee, SHOOTER, c.seq), ev);
    expect(ev.attackCount).toBe(1);
    const a = ev.attacks[0] as AttackEvent;
    expect(a.weapon).toBe(Slot.PRIMARY);
    expectVec(a.origin, EYE);
    // At 10 m the hip spread (0.0125 rad) strays at most 12.5 cm: inside the head's 13.5 cm.
    const out = createHitscanResult();
    expect(
      resolveAttack(world, a, DEFAULT_WEAPON_TUNING, [pose(1, 0, -10)], SHOOTER, FFA, out),
    ).toBe(HitscanKind.PLAYER);
    expect(out.zone).toBe(HitZone.HEAD);
    expect(out.damage).toBeCloseTo(57.2, 12);
    expect(out.dist).toBeGreaterThan(10 - HEAD_RADIUS - 1e-9);
  });
});
