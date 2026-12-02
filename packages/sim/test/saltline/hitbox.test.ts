import { describe, expect, it } from 'vitest';
import {
  BODY_BOTTOM,
  BODY_LEAN,
  BODY_RADIUS,
  BODY_TOP,
  bodySegment,
  CROUCH_EYE,
  copyHitPose,
  createHitPose,
  createRay,
  createVolumeHit,
  crouchAmount,
  crouchDrop,
  HEAD_RADIUS,
  HitZone,
  headCenter,
  rayCapsule,
  rayPose,
  raySphere,
  STAND_EYE,
} from '../../src/saltline/hitbox.ts';
import { DEFAULT_MOVE_TUNING } from '../../src/saltline/player.ts';
import type { Vec3 } from '../../src/saltline/types.ts';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const FWD = v(0, 0, -1);

function unit(x: number, y: number, z: number): Vec3 {
  const l = Math.hypot(x, y, z);
  return v(x / l, y / l, z / l);
}

/** Distance from p to segment a-b. */
function segDist(p: Vec3, a: Vec3, b: Vec3): number {
  const bx = b.x - a.x;
  const by = b.y - a.y;
  const bz = b.z - a.z;
  const bb = bx * bx + by * by + bz * bz;
  let s = bb > 0 ? ((p.x - a.x) * bx + (p.y - a.y) * by + (p.z - a.z) * bz) / bb : 0;
  s = Math.min(1, Math.max(0, s));
  return Math.hypot(p.x - a.x - bx * s, p.y - a.y - by * s, p.z - a.z - bz * s);
}

/**
 * Independent oracle for the capsule entry distance, or -1. The distance from a point moving
 * along a line to a segment is convex in t, so a ternary search finds the closest approach and a
 * bisection the first crossing. Returns NaN when the ray grazes the surface (closest approach
 * within 1 mm of the radius), where both methods are ill-conditioned.
 */
function oracleCapsule(o: Vec3, d: Vec3, a: Vec3, b: Vec3, r: number, max: number): number {
  const at = (t: number): number => segDist(v(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t), a, b);
  if (at(0) <= r) return 0;
  let lo = 0;
  let hi = max;
  for (let i = 0; i < 200; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (at(m1) < at(m2)) hi = m2;
    else lo = m1;
  }
  const tMin = (lo + hi) / 2;
  const dMin = at(tMin);
  if (Math.abs(dMin - r) < 1e-3) return Number.NaN;
  if (dMin > r) return -1;
  let x0 = 0;
  let x1 = tMin;
  for (let i = 0; i < 200; i++) {
    const m = (x0 + x1) / 2;
    if (at(m) > r) x0 = m;
    else x1 = m;
  }
  return (x0 + x1) / 2;
}

describe('hit volume constants', () => {
  it('match the bot rig and the movement eye heights', () => {
    expect(HEAD_RADIUS).toBe(0.135);
    expect(BODY_RADIUS).toBe(0.24);
    expect(STAND_EYE).toBe(1.68);
    expect(CROUCH_EYE).toBe(1.05);
    expect(BODY_BOTTOM).toBe(0.24);
    expect(BODY_TOP).toBe(1.28);
    expect(BODY_LEAN).toBe(0.04);
    // The head sits at the eye movement uses, so hit volumes follow the predicted pose.
    expect(STAND_EYE).toBe(DEFAULT_MOVE_TUNING.standEye);
    expect(CROUCH_EYE).toBe(DEFAULT_MOVE_TUNING.crouchEye);
  });
});

describe('poses', () => {
  it('creates a standing pose in play and copies every field', () => {
    const p = createHitPose(5);
    expect(p).toEqual({
      id: 5,
      team: -1,
      alive: true,
      x: 0,
      y: 0,
      z: 0,
      eye: 1.68,
      standEye: 1.68,
      crouchEye: 1.05,
      yaw: 0,
    });
    // A room with its own eye heights stands at its own standing eye.
    expect(createHitPose(1, 1.75, 1.0)).toMatchObject({
      id: 1,
      eye: 1.75,
      standEye: 1.75,
      crouchEye: 1,
    });
    const src = {
      id: 2,
      team: 1,
      alive: false,
      x: 1,
      y: 2,
      z: 3,
      eye: 1.2,
      standEye: 1.75,
      crouchEye: 1.0,
      yaw: 0.5,
    };
    const dst = createHitPose();
    expect(copyHitPose(dst, src)).toBe(dst);
    expect(dst).toEqual(src);
    expect(createRay()).toEqual({ origin: v(0, 0, 0), dir: v(0, 0, -1) });
    expect(createVolumeHit()).toEqual({ zone: HitZone.NONE, dist: -1 });
  });

  it('measures crouch from the eye height, clamped to [0, 1]', () => {
    expect(crouchAmount(STAND_EYE)).toBe(0);
    expect(crouchAmount(CROUCH_EYE)).toBe(1);
    expect(crouchAmount((STAND_EYE + CROUCH_EYE) / 2)).toBeCloseTo(0.5, 12);
    expect(crouchAmount(2.5)).toBe(0);
    expect(crouchAmount(0.3)).toBe(1);
    // Between a room's own eye heights.
    expect(crouchAmount(1.75, 1.75, 1.0)).toBe(0);
    expect(crouchAmount(1.0, 1.75, 1.0)).toBe(1);
    expect(crouchAmount(1.375, 1.75, 1.0)).toBeCloseTo(0.5, 12);
    expect(crouchAmount(0.5, 1.75, 1.0)).toBe(1);
    // Eye heights that leave no room to crouch: never crouched.
    expect(crouchAmount(1.2, 1.5, 1.5)).toBe(0);
    expect(crouchAmount(1.2, 1.0, 1.5)).toBe(0);
    expect(crouchAmount(1.2, Number.NaN, 1.0)).toBe(0);
  });

  it('drops the body top as far as the eye has dropped, up to the eye heights apart', () => {
    expect(crouchDrop(STAND_EYE)).toBe(0);
    expect(crouchDrop(CROUCH_EYE)).toBe(STAND_EYE - CROUCH_EYE);
    expect(crouchDrop(0.3)).toBe(STAND_EYE - CROUCH_EYE);
    expect(crouchDrop((STAND_EYE + CROUCH_EYE) / 2)).toBeCloseTo((STAND_EYE - CROUCH_EYE) / 2, 12);
    // Between a room's own eye heights, and with none to crouch between.
    expect(crouchDrop(1.0, 1.75, 1.0)).toBe(0.75);
    expect(crouchDrop(1.375, 1.75, 1.0)).toBeCloseTo(0.375, 12);
    expect(crouchDrop(1.2, 1.5, 1.5)).toBe(0);
  });

  it('puts the head at the eye and drops the capsule top from 1.28 m as far as the eye', () => {
    const p = createHitPose();
    p.x = 10;
    p.y = 2;
    p.z = -3;
    const h = headCenter(p, v(0, 0, 0));
    expect(h.x).toBe(10);
    expect(h.y).toBeCloseTo(3.68, 12);
    expect(h.z).toBe(-3);
    const a = v(0, 0, 0);
    const b = v(0, 0, 0);
    bodySegment(p, a, b);
    expect(a.x).toBe(10);
    expect(a.y).toBeCloseTo(2.24, 12);
    expect(a.z).toBe(-3);
    expect(b.x).toBeCloseTo(10, 12);
    expect(b.y).toBeCloseTo(3.28, 12);
    expect(b.z).toBeCloseTo(-3.04, 12); // leans 0.04 m toward -z, where yaw 0 faces

    p.eye = CROUCH_EYE;
    headCenter(p, h);
    expect(h.y).toBeCloseTo(3.05, 12);
    bodySegment(p, a, b);
    expect(b.y).toBeCloseTo(2.65, 12); // 2 + 1.28 - (1.68 - 1.05)
    expect(a.y).toBeCloseTo(2.24, 12);

    p.eye = (STAND_EYE + CROUCH_EYE) / 2;
    bodySegment(p, a, b);
    expect(b.y).toBeCloseTo(2 + 1.28 - 0.315, 12);
  });

  it("follows the pose's own eye heights, as a room's tuning sets them", () => {
    // Standing eye 1.75 m, crouched 1.0 m: the capsule top drops 0.75 m, and the head keeps its
    // height above it all the way down.
    const p = createHitPose(0, 1.75, 1.0);
    const h = v(0, 0, 0);
    const a = v(0, 0, 0);
    const b = v(0, 0, 0);
    for (const [eye, top] of [
      [1.75, 1.28],
      [1.375, 0.905],
      [1.0, 0.53],
      [0.8, 0.53],
    ] as const) {
      p.eye = eye;
      headCenter(p, h);
      bodySegment(p, a, b);
      expect(b.y).toBeCloseTo(top, 12);
      if (eye >= 1.0) expect(h.y - b.y).toBeCloseTo(1.75 - 1.28, 12);
    }
    // Default heights too: the head stays 0.40 m above the capsule top while crouching.
    const q = createHitPose();
    for (const eye of [STAND_EYE, 1.5, 1.3, CROUCH_EYE]) {
      q.eye = eye;
      headCenter(q, h);
      bodySegment(q, a, b);
      expect(h.y - b.y).toBeCloseTo(STAND_EYE - BODY_TOP, 12);
    }
  });

  it('keeps the capsule upright for eye heights with no crouch or a very deep one', () => {
    const a = v(0, 0, 0);
    const b = v(0, 0, 0);
    // No room to crouch: the top stays at standing height.
    const flat = createHitPose(0, 1.5, 1.5);
    flat.eye = 1.2;
    bodySegment(flat, a, b);
    expect(b.y).toBe(BODY_TOP);
    // A crouch deeper than the capsule is long stops the top at the lower end.
    const deep = createHitPose(0, 1.68, 0.5);
    deep.eye = 0.5;
    bodySegment(deep, a, b);
    expect(b.y).toBe(BODY_BOTTOM);
    expect(a.y).toBe(BODY_BOTTOM);
  });

  it('leans the capsule top toward the facing direction', () => {
    const p = createHitPose();
    const a = v(0, 0, 0);
    const b = v(0, 0, 0);
    p.yaw = Math.PI / 2; // faces -x
    bodySegment(p, a, b);
    expect(b.x).toBeCloseTo(-0.04, 12);
    expect(b.z).toBeCloseTo(0, 12);
    p.yaw = Math.PI; // faces +z
    bodySegment(p, a, b);
    expect(b.x).toBeCloseTo(0, 12);
    expect(b.z).toBeCloseTo(0.04, 12);
    expect(a.x).toBe(0);
    expect(a.z).toBe(0);
  });
});

describe('raySphere', () => {
  const c = v(0, 1.68, 0);

  it('returns the entry distance', () => {
    expect(raySphere(v(0, 1.68, 5), FWD, c, 0.135, 100)).toBeCloseTo(4.865, 12);
    // Off-centre: half-chord sqrt(r^2 - 0.1^2).
    const t = raySphere(v(0.1, 1.68, 5), FWD, c, 0.135, 100);
    expect(t).toBeCloseTo(5 - Math.sqrt(0.135 ** 2 - 0.01), 12);
  });

  it('misses beside, behind and beyond maxDist', () => {
    expect(raySphere(v(0, 1.9, 5), FWD, c, 0.135, 100)).toBe(-1);
    expect(raySphere(v(0, 1.68, 5), v(0, 0, 1), c, 0.135, 100)).toBe(-1);
    expect(raySphere(v(0, 1.68, 5), FWD, c, 0.135, 4.8)).toBe(-1);
    expect(raySphere(v(0, 1.68, 5), FWD, c, 0.135, 4.87)).toBeCloseTo(4.865, 12);
  });

  it('returns 0 when the origin is inside', () => {
    expect(raySphere(v(0, 1.7, 0.05), FWD, c, 0.135, 100)).toBe(0);
    expect(raySphere(v(0, 1.7, 0.05), v(0, 0, 1), c, 0.135, 100)).toBe(0);
  });
});

describe('rayCapsule', () => {
  const a = v(0, 0.24, 0);
  const b = v(0, 1.28, 0);
  const r = 0.24;

  it('hits the side between the ends', () => {
    expect(rayCapsule(v(0, 0.8, 5), FWD, a, b, r, 100)).toBeCloseTo(4.76, 12);
    expect(rayCapsule(v(5, 0.8, 0), v(-1, 0, 0), a, b, r, 100)).toBeCloseTo(4.76, 12);
  });

  it('hits the rounded ends', () => {
    // Above the top end: the top sphere's chord.
    const t = rayCapsule(v(0, 1.4, 5), FWD, a, b, r, 100);
    expect(t).toBeCloseTo(5 - Math.sqrt(0.24 ** 2 - 0.12 ** 2), 12);
    // Below the bottom end.
    const u = rayCapsule(v(0, 0.1, 5), FWD, a, b, r, 100);
    expect(u).toBeCloseTo(5 - Math.sqrt(0.24 ** 2 - 0.14 ** 2), 12);
  });

  it('handles rays along the axis', () => {
    expect(rayCapsule(v(0, -5, 0), v(0, 1, 0), a, b, r, 100)).toBeCloseTo(5, 12);
    expect(rayCapsule(v(0, 5, 0), v(0, -1, 0), a, b, r, 100)).toBeCloseTo(3.48, 12);
    expect(rayCapsule(v(0.3, 5, 0), v(0, -1, 0), a, b, r, 100)).toBe(-1);
  });

  it('misses beside, above, behind and beyond maxDist', () => {
    expect(rayCapsule(v(0.25, 0.8, 5), FWD, a, b, r, 100)).toBe(-1);
    expect(rayCapsule(v(0, 1.53, 5), FWD, a, b, r, 100)).toBe(-1);
    expect(rayCapsule(v(0, 0.8, 5), v(0, 0, 1), a, b, r, 100)).toBe(-1);
    expect(rayCapsule(v(0, 0.8, 5), FWD, a, b, r, 4.7)).toBe(-1);
    expect(rayCapsule(v(0, 0.8, 5), FWD, a, b, r, 4.8)).toBeCloseTo(4.76, 12);
  });

  it('returns 0 when the origin is inside', () => {
    expect(rayCapsule(v(0.1, 0.8, 0), FWD, a, b, r, 100)).toBe(0);
    expect(rayCapsule(v(0, 1.4, 0.05), v(0, 1, 0), a, b, r, 100)).toBe(0);
  });

  it('degenerates to a sphere when both ends coincide', () => {
    expect(rayCapsule(v(0, 1, 5), FWD, v(0, 1, 0), v(0, 1, 0), 0.5, 100)).toBeCloseTo(4.5, 12);
  });

  it('agrees with an independent oracle on random rays', () => {
    let seed = 12345;
    const rnd = (): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return seed / 4294967296;
    };
    let compared = 0;
    let hits = 0;
    for (let i = 0; i < 400; i++) {
      const sa = v(rnd() - 0.5, rnd() * 2, rnd() - 0.5);
      const sb = v(sa.x + (rnd() - 0.5) * 0.4, sa.y + rnd() * 1.2, sa.z + (rnd() - 0.5) * 0.4);
      const o = v((rnd() - 0.5) * 8, rnd() * 3, (rnd() - 0.5) * 8);
      // Aim roughly at the capsule so about half the rays hit.
      const d = unit(
        sa.x - o.x + (rnd() - 0.5) * 1.2,
        sa.y + 0.5 - o.y + (rnd() - 0.5) * 1.2,
        sa.z - o.z + (rnd() - 0.5) * 1.2,
      );
      const expected = oracleCapsule(o, d, sa, sb, r, 12);
      if (Number.isNaN(expected)) continue;
      const got = rayCapsule(o, d, sa, sb, r, 12);
      if (expected < 0) expect(got).toBe(-1);
      else {
        expect(got).toBeCloseTo(expected, 6);
        hits++;
      }
      compared++;
    }
    expect(compared).toBeGreaterThan(300);
    expect(hits).toBeGreaterThan(50);
  });
});

describe('rayPose', () => {
  const out = createVolumeHit();

  it('reports the head for a ray at eye height and the body below it', () => {
    const p = createHitPose();
    expect(rayPose(v(0, 1.68, 5), FWD, p, 100, out)).toBe(HitZone.HEAD);
    expect(out.zone).toBe(HitZone.HEAD);
    expect(out.dist).toBeCloseTo(4.865, 12);
    expect(rayPose(v(0, 1.0, 5), FWD, p, 100, out)).toBe(HitZone.BODY);
    expect(out.dist).toBeGreaterThan(4.7);
    expect(out.dist).toBeLessThan(4.8);
  });

  it('misses above the head, beside the body and beyond maxDist', () => {
    const p = createHitPose();
    expect(rayPose(v(0, 1.9, 5), FWD, p, 100, out)).toBe(HitZone.NONE);
    expect(out.dist).toBe(-1);
    expect(rayPose(v(0.4, 1.0, 5), FWD, p, 100, out)).toBe(HitZone.NONE);
    expect(rayPose(v(0, 1.68, 5), FWD, p, 4, out)).toBe(HitZone.NONE);
  });

  it('lowers the head and the capsule top when crouched', () => {
    const p = createHitPose();
    p.eye = CROUCH_EYE;
    // Standing head height now passes over the crouched player (head top 1.185).
    expect(rayPose(v(0, 1.68, 5), FWD, p, 100, out)).toBe(HitZone.NONE);
    // Above the capsule's reach (0.65 + 0.24 = 0.89) the head is exposed.
    expect(rayPose(v(0, 1.15, 5), FWD, p, 100, out)).toBe(HitZone.HEAD);
    expect(out.dist).toBeCloseTo(5 - Math.sqrt(0.135 ** 2 - 0.1 ** 2), 12);
    expect(rayPose(v(0, 5, 0), v(0, -1, 0), p, 100, out)).toBe(HitZone.HEAD);
    expect(out.dist).toBeCloseTo(5 - 1.185, 12);
    expect(rayPose(v(0, 0.6, 5), FWD, p, 100, out)).toBe(HitZone.BODY);
  });

  it('crouched, the head stays clear of the capsule as it does standing', () => {
    // The capsule top drops as far as the eye, so a level ray at the crouched head hits the head,
    // and one between the capsule's top (0.89) and the head's bottom (0.915) misses both. The same
    // holds standing, between 1.52 and 1.545.
    const p = createHitPose();
    p.eye = CROUCH_EYE;
    expect(rayPose(v(0, 1.05, 5), FWD, p, 100, out)).toBe(HitZone.HEAD);
    expect(out.dist).toBeCloseTo(5 - HEAD_RADIUS, 12);
    expect(rayPose(v(0, 0.9, 5), FWD, p, 100, out)).toBe(HitZone.NONE);
    p.eye = STAND_EYE;
    expect(rayPose(v(0, 1.53, 5), FWD, p, 100, out)).toBe(HitZone.NONE);
  });

  it('lets the nearer volume win and the head win ties', () => {
    const p = createHitPose();
    // From above: the head's top (1.815) comes before the capsule's top (about 1.52).
    expect(rayPose(v(0, 5, 0), v(0, -1, 0), p, 100, out)).toBe(HitZone.HEAD);
    expect(out.dist).toBeCloseTo(5 - 1.815, 12);
    // From below: the capsule's bottom comes first.
    expect(rayPose(v(0, -5, 0), v(0, 1, 0), p, 100, out)).toBe(HitZone.BODY);
    expect(out.dist).toBeCloseTo(5, 12);
    // Inside both volumes (a room whose standing head dips into the capsule top): a tie at 0, and
    // the head wins.
    const low = createHitPose(0, 1.6, 0.9);
    expect(rayPose(v(0, 1.5, 0), FWD, low, 100, out)).toBe(HitZone.HEAD);
    expect(out.dist).toBe(0);
  });

  it('ignores alive and team (callers filter) and follows the pose position', () => {
    const p = createHitPose(3);
    p.alive = false;
    p.team = 1;
    p.x = 20;
    p.y = 1.5;
    p.z = -40;
    expect(rayPose(v(20, 3.18, 0), FWD, p, 100, out)).toBe(HitZone.HEAD);
    expect(out.dist).toBeCloseTo(40 - 0.135, 10);
  });
});
