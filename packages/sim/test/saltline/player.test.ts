// Player movement (packages/sim/src/saltline/player.ts) on small worlds built in code: speeds and
// the move-vector cap, sprint rules, jumps with coyote time and buffering, headroom, landings and
// fall damage, sea rescues, regeneration, the out-of-play body and events. determinism.test.ts
// checks the same code tick for tick against the original controller.
import { describe, expect, it } from 'vitest';
import {
  clearMoveEvents,
  createMoveEvents,
  DAMAGE_TICKS_MAX,
  DEFAULT_MOVE_TUNING,
  damagePlayer,
  horizontalSpeed,
  type MoveEvents,
  moveLimits,
  stepPlayer,
  TIMER_SPENT,
} from '../../src/saltline/player.ts';
import {
  createPlayerState,
  createStepEvents,
  type PlayerState,
  resetPlayer,
} from '../../src/saltline/state.ts';
import { DEFAULT_TUNING, type Tuning } from '../../src/saltline/tuning.ts';
import { Btn, type Command, createCommand, TICK_DT } from '../../src/saltline/types.ts';
import { createWorld, type World } from '../../src/saltline/world.ts';

const M = DEFAULT_MOVE_TUNING;
/** Facing +x: forward motion is (-sin yaw, -cos yaw). */
const FACE_PX = -Math.PI / 2;

/** A flat field, 100 m across, with the sea out of reach. */
function field(): World {
  return createWorld({
    bounds: { min: { x: -50, y: -10, z: -50 }, max: { x: 50, y: 40, z: 50 } },
    groundY: 0,
    seaY: -300,
    quayX: 1e9,
  });
}

interface Sim {
  w: World;
  p: PlayerState;
  c: Command;
  ev: MoveEvents;
  t: Tuning;
}

function sim(w: World = field(), x = 0, y = 0, z = 0, yaw = 0, t: Tuning = DEFAULT_TUNING): Sim {
  const p = createPlayerState(t);
  resetPlayer(p, x, y, z, yaw, t);
  const c = createCommand();
  c.yaw = yaw;
  return { w, p, c, ev: createMoveEvents(), t };
}

function step(s: Sim): MoveEvents {
  stepPlayer(s.w, s.p, s.c, s.t, s.ev);
  return s.ev;
}

/** Steps n ticks with the current command and returns the highest speed seen. */
function run(s: Sim, n: number): number {
  let top = 0;
  for (let i = 0; i < n; i++) {
    step(s);
    top = Math.max(top, s.p.speed);
  }
  return top;
}

/** Steps until `until` holds (at most n ticks) and returns the tick it held on, or -1. */
function runUntil(s: Sim, n: number, until: (ev: MoveEvents, p: PlayerState) => boolean): number {
  for (let i = 0; i < n; i++) if (until(step(s), s.p)) return i;
  return -1;
}

/** A player on the field after a second of one command (and aim-down-sights blend). */
function speedFor(moveX: number, moveZ: number, buttons = 0, ads = 0): Sim {
  const s = sim();
  s.c.moveX = moveX;
  s.c.moveZ = moveZ;
  s.c.buttons = buttons;
  s.p.weapon.ads = ads;
  run(s, 60);
  return s;
}

describe('moveLimits', () => {
  it('turns the timers into tick counts that flip on the same tick as the original', () => {
    expect({ ...moveLimits(M) }).toEqual({ coyote: 7, jumpBuffer: 7, landAir: 8, regen: 241 });
  });

  it('follows changes to the tuning', () => {
    expect(moveLimits({ ...M, coyoteTime: 0.24 }).coyote).toBe(14);
    // 60 sums of 1/60 come to 1.0000000000000013, past 1; 240 of them stay just under 4
    expect(moveLimits({ ...M, regenDelay: 1 }).regen).toBe(60);
    expect(moveLimits({ ...M, regenDelay: 2 }).regen).toBe(121);
    expect(moveLimits(M).coyote).toBe(7);
    expect(moveLimits(M).regen).toBe(241);
  });
});

describe('ground movement', () => {
  it('walks forward at walk speed', () => {
    const s = speedFor(0, 1);
    expect(s.p.speed).toBe(M.walkSpeed);
    expect(s.p.vel.z).toBe(-M.walkSpeed);
    expect(s.p.pos.z).toBeLessThan(-3);
    expect(s.p.sprinting).toBe(false);
  });

  it('moves along the view yaw', () => {
    const s = sim(field(), 0, 0, 0, FACE_PX);
    s.c.moveZ = 1;
    run(s, 60);
    expect(s.p.vel.x).toBeCloseTo(M.walkSpeed, 12);
    expect(s.p.vel.z).toBeCloseTo(0, 12);
    expect(s.p.yaw).toBe(FACE_PX);
  });

  it('caps the move vector at length 1: a full diagonal walks at walk speed', () => {
    const s = speedFor(127 / 127, 127 / 127);
    expect(s.p.speed).toBeCloseTo(M.walkSpeed, 12);
    expect(s.p.speed).toBeLessThan(M.walkSpeed * 1.0000001);
  });

  it('caps the move vector at length 1: a long sprint vector reaches sprint speed, no more', () => {
    // (76/127, 1) is 1.165 long and passes the sprint test (|x| < 0.6) before and after the cap
    const s = sim();
    s.c.moveX = 76 / 127;
    s.c.moveZ = 1;
    s.c.buttons = Btn.SPRINT;
    const top = run(s, 120);
    expect(s.p.sprinting).toBe(true);
    expect(top).toBeLessThanOrEqual(M.sprintSpeed + 1e-12);
    expect(s.p.speed).toBeCloseTo(M.sprintSpeed, 12);
  });

  it('never exceeds walk speed, or sprint speed while sprinting, in any direction', () => {
    for (let x = -127; x <= 127; x += 254 / 12) {
      for (let z = -127; z <= 127; z += 254 / 12) {
        for (const buttons of [0, Btn.SPRINT]) {
          const s = sim();
          s.c.moveX = Math.round(x) / 127;
          s.c.moveZ = Math.round(z) / 127;
          s.c.buttons = buttons;
          const top = run(s, 90);
          const cap = buttons && s.p.sprinting ? M.sprintSpeed : M.walkSpeed;
          expect(
            top,
            `move (${Math.round(x)}, ${Math.round(z)}) buttons ${buttons}`,
          ).toBeLessThanOrEqual(cap + 1e-12);
        }
      }
    }
  });

  it('walks backwards at 0.82 of the speed', () => {
    expect(speedFor(0, -1).p.speed).toBeCloseTo(M.walkSpeed * 0.82, 12);
  });

  it('comes to a full stop on the ground without input', () => {
    const s = speedFor(0, 1);
    s.c.moveZ = 0;
    run(s, 20);
    expect(s.p.speed).toBe(0);
    expect(s.p.vel.x === 0 && s.p.vel.z === 0).toBe(true);
  });

  it('crouches at crouch speed and blends towards aim speed with the weapon raised', () => {
    expect(speedFor(0, 1, Btn.CROUCH).p.speed).toBeCloseTo(M.crouchSpeed, 12);
    expect(speedFor(0, 1, 0, 1).p.speed).toBeCloseTo(M.adsSpeed, 12);
    expect(speedFor(0, 1, 0, 0.5).p.speed).toBeCloseTo((M.walkSpeed + M.adsSpeed) / 2, 12);
  });

  it('keeps x and z 0.4 m inside the bounds', () => {
    const s = sim(field(), 45, 0, -45, FACE_PX);
    s.c.moveZ = 1;
    run(s, 180);
    expect(s.p.pos.x).toBe(s.w.bounds.max.x - 0.4);
    s.c.yaw = 0;
    run(s, 180);
    expect(s.p.pos.z).toBe(s.w.bounds.min.z + 0.4);
  });

  it('takes yaw from the command and clamps pitch to the limit', () => {
    const s = sim();
    s.c.yaw = 1.234;
    s.c.pitch = 3;
    step(s);
    expect(s.p.yaw).toBe(1.234);
    expect(s.p.pitch).toBe(M.pitchLimit);
    s.c.pitch = -3;
    step(s);
    expect(s.p.pitch).toBe(-M.pitchLimit);
  });

  it('falls a footstep per stride', () => {
    const count = (buttons: number) => {
      const s = sim();
      s.c.moveZ = 1;
      s.c.buttons = buttons;
      let steps = 0;
      for (let i = 0; i < 600; i++) if (step(s).footstep) steps++;
      return steps;
    };
    // 10 s at 3.8 m/s over 1.55 m strides, and at 6.4 m/s over 2.1 m strides
    expect(count(0)).toBeGreaterThanOrEqual(23);
    expect(count(0)).toBeLessThanOrEqual(25);
    expect(count(Btn.SPRINT)).toBeGreaterThanOrEqual(29);
    expect(count(Btn.SPRINT)).toBeLessThanOrEqual(31);
  });

  it('eases the eye towards the crouched height', () => {
    const s = sim();
    s.c.buttons = Btn.CROUCH;
    step(s);
    expect(s.p.eye).toBe(M.crouchEye + (M.standEye - M.crouchEye) * Math.exp(-M.eyeRate * TICK_DT));
    run(s, 60);
    expect(s.p.eye).toBeCloseTo(M.crouchEye, 3);
  });
});

describe('sprint rules', () => {
  it('starts sprinting once faster than 0.6 of walk speed, then runs at sprint speed', () => {
    const s = sim();
    s.c.moveZ = 1;
    s.c.buttons = Btn.SPRINT;
    let start = 0;
    for (let i = 0; i < 60; i++) {
      step(s);
      expect(s.p.sprinting, `tick ${i}`).toBe(start > M.walkSpeed * 0.6);
      start = s.p.speed;
    }
    expect(s.p.speed).toBe(M.sprintSpeed);
  });

  it('starts a sprint only above 0.6 of walk speed, not at it', () => {
    for (const [speed, sprinting] of [
      [M.walkSpeed * 0.6, false],
      [M.walkSpeed * 0.6 + 1e-9, true],
    ] as const) {
      const s = sim();
      s.p.vel.z = -speed;
      s.p.speed = speed;
      s.c.moveZ = 1;
      s.c.buttons = Btn.SPRINT;
      step(s);
      expect(s.p.sprinting, `${speed} m/s`).toBe(sprinting);
    }
  });

  it('needs the button, mostly forward input, no crouch, no attack and the weapon mostly lowered', () => {
    const blend = (speed: number, ads: number) =>
      speed + (Math.min(speed, M.adsSpeed) - speed) * ads;
    const cases: [string, number, number, number, number, boolean, number][] = [
      // name, moveX, moveZ, buttons, aim blend, sprinting, speed after a second
      ['sprint', 0, 1, Btn.SPRINT, 0, true, M.sprintSpeed],
      ['no button', 0, 1, 0, 0, false, M.walkSpeed],
      ['attacking', 0, 1, Btn.SPRINT | Btn.ATTACK, 0, false, M.walkSpeed],
      ['crouched', 0, 1, Btn.SPRINT | Btn.CROUCH, 0, false, M.crouchSpeed],
      ['aim 0.3', 0, 1, Btn.SPRINT, 0.3, true, blend(M.sprintSpeed, 0.3)],
      ['aim 0.35', 0, 1, Btn.SPRINT, 0.35, false, blend(M.walkSpeed, 0.35)],
      ['strafe 0.59', 0.59, 0.7, Btn.SPRINT, 0, true, M.sprintSpeed * Math.hypot(0.59, 0.7)],
      ['strafe 0.6', 0.6, 0.7, Btn.SPRINT, 0, false, M.walkSpeed * Math.hypot(0.6, 0.7)],
      ['forward 0.56', 0, 0.56, Btn.SPRINT, 0, true, M.sprintSpeed * 0.56],
      ['forward 0.55', 0, 0.55, Btn.SPRINT, 0, false, M.walkSpeed * 0.55],
    ];
    for (const [name, moveX, moveZ, buttons, ads, sprinting, speed] of cases) {
      const s = speedFor(moveX, moveZ, buttons, ads);
      expect(s.p.sprinting, name).toBe(sprinting);
      expect(s.p.speed, name).toBeCloseTo(speed, 12);
    }
  });

  it('clamps the aim blend to 0..1', () => {
    expect(speedFor(0, 1, 0, 2).p.speed).toBeCloseTo(M.adsSpeed, 12);
    expect(speedFor(0, 1, Btn.SPRINT, -1).p.speed).toBe(M.sprintSpeed);
  });

  it('keeps sprinting through a jump while the button holds, and stops when it is let go', () => {
    const s = speedFor(0, 1, Btn.SPRINT);
    expect(s.p.sprinting).toBe(true);
    s.c.buttons = Btn.SPRINT | Btn.JUMP;
    expect(step(s).jumped).toBe(true);
    run(s, 5);
    expect(s.p.onGround).toBe(false);
    expect(s.p.sprinting).toBe(true);
    s.c.buttons = Btn.JUMP;
    step(s);
    expect(s.p.onGround).toBe(false);
    expect(s.p.sprinting).toBe(false);
  });

  it("can't start a sprint in the air", () => {
    const s = speedFor(0, 1);
    s.c.buttons = Btn.JUMP;
    expect(step(s).jumped).toBe(true);
    s.c.buttons = Btn.JUMP | Btn.SPRINT;
    run(s, 10);
    expect(s.p.onGround).toBe(false);
    expect(s.p.sprinting).toBe(false);
  });
});

describe('jumping', () => {
  it('jumps on a press, not while the button is held, and again on a new press', () => {
    const s = sim();
    s.c.buttons = Btn.JUMP;
    expect(step(s).jumped).toBe(true);
    expect(s.p.onGround).toBe(false);
    expect(s.p.vel.y).toBeGreaterThan(0);
    let jumps = 0;
    let landed = -1;
    for (let i = 0; i < 120; i++) {
      if (step(s).jumped) jumps++;
      if (landed < 0 && s.p.onGround) landed = i;
    }
    expect(landed).toBeGreaterThan(0);
    expect(jumps).toBe(0);
    s.c.buttons = 0;
    expect(step(s).jumped).toBe(false);
    s.c.buttons = Btn.JUMP;
    expect(step(s).jumped).toBe(true);
  });

  it('rises to the jump apex and comes back down', () => {
    const s = sim();
    s.c.buttons = Btn.JUMP;
    let top = 0;
    for (let i = 0; i < 60; i++) {
      step(s);
      top = Math.max(top, s.p.pos.y);
    }
    expect(top).toBeCloseTo(M.jumpApex, 2);
    expect(top).toBeLessThanOrEqual(M.jumpApex);
    expect(s.p.onGround).toBe(true);
    expect(s.p.pos.y).toBe(0);
  });

  it("doesn't count a jump held through a reset as a press", () => {
    const s = sim();
    s.c.buttons = Btn.JUMP;
    expect(step(s).jumped).toBe(true);
    resetPlayer(s.p, 0, 0, 0, 0, s.t);
    expect(step(s).jumped).toBe(false);
  });

  it('jumps in the air while the coyote timer is under its limit', () => {
    const coyote = moveLimits(M).coyote;
    for (const [ticks, jumps] of [
      [coyote - 1, true],
      [coyote, false],
    ] as const) {
      const s = sim(field(), 0, 10, 0);
      s.p.onGround = false;
      s.p.coyoteTicks = ticks;
      s.c.buttons = Btn.JUMP;
      expect(step(s).jumped, `coyote ticks ${ticks}`).toBe(jumps);
    }
  });

  it('jumps up to the coyote limit of ticks after walking off a ledge', () => {
    const coyote = moveLimits(M).coyote;
    for (const [after, jumps] of [
      [coyote, true],
      [coyote + 1, false],
    ] as const) {
      const w = field();
      w.addBox([-10, 0, -5], [0, 2, 5]);
      const s = sim(w, -1, 2, 0, FACE_PX);
      s.c.moveZ = 1;
      expect(runUntil(s, 120, (_ev, p) => !p.onGround)).toBeGreaterThan(0);
      run(s, after - 1);
      s.c.buttons = Btn.JUMP;
      expect(step(s).jumped, `${after} ticks after leaving`).toBe(jumps);
    }
  });

  it('buffers a jump pressed shortly before touching down', () => {
    const jumpBuffer = moveLimits(M).jumpBuffer;
    const falling = () => {
      const s = sim(field(), 0, 3, 0);
      s.p.onGround = false;
      return s;
    };
    const touchdown = runUntil(falling(), 120, (_ev, p) => p.onGround);
    expect(touchdown).toBeGreaterThan(jumpBuffer);
    for (const [press, jumps] of [
      [touchdown - (jumpBuffer - 1), true],
      [touchdown - jumpBuffer, false],
    ] as const) {
      const s = falling();
      let jumpedAt = -1;
      for (let i = 0; i < touchdown + 30; i++) {
        if (i === press) s.c.buttons = Btn.JUMP;
        if (step(s).jumped && jumpedAt < 0) jumpedAt = i;
      }
      expect(jumpedAt, `pressed on tick ${press}`).toBe(jumps ? touchdown + 1 : -1);
    }
  });
});

describe('headroom', () => {
  /** A crouched player on a field with a slab from 1.3 m to 2 m over x and z in -2..2. */
  function underSlab(x: number): Sim {
    const w = field();
    w.addBox([-2, 1.3, -2], [2, 2, 2]);
    const s = sim(w, x, 0, 0, FACE_PX);
    s.p.crouching = true;
    return s;
  }

  it('stays crouched under a low ceiling and stands up once clear of it', () => {
    const s = underSlab(0);
    step(s);
    expect(s.p.crouching).toBe(true);
    s.c.moveZ = 1;
    expect(runUntil(s, 240, (_ev, p) => !p.crouching)).toBeGreaterThan(0);
    // the headroom test uses 0.9 of the radius
    const clear = 2 + 0.9 * M.radius;
    expect(s.p.pos.x).toBeGreaterThan(clear);
    expect(s.p.pos.x).toBeLessThan(clear + 0.1);
  });

  it("can't jump without room to stand", () => {
    for (const buttons of [Btn.JUMP, Btn.CROUCH | Btn.JUMP]) {
      const s = underSlab(0);
      s.c.buttons = buttons;
      expect(step(s).jumped, `buttons ${buttons}`).toBe(false);
      expect(s.p.crouching).toBe(true);
      expect(s.p.pos.y).toBe(0);
    }
  });

  it('jumps out of a crouch where there is room, standing up', () => {
    const s = underSlab(5);
    s.c.buttons = Btn.CROUCH | Btn.JUMP;
    expect(step(s).jumped).toBe(true);
    expect(s.p.crouching).toBe(false);
  });
});

/** A player let go `y` metres above the field. */
function drop(y: number): Sim {
  const s = sim(field(), 0, y, 0);
  s.p.onGround = false;
  return s;
}

describe('falling and landing', () => {
  it('falls no faster than the terminal speed', () => {
    const s = drop(1000);
    let low = 0;
    for (let i = 0; i < 200; i++) {
      step(s);
      low = Math.min(low, s.p.vel.y);
    }
    // the second half of the gravity step comes after the cap
    expect(low).toBe(-M.maxFallSpeed - M.gravity * TICK_DT * 0.5);
    expect(s.p.fallSpeed).toBe(M.maxFallSpeed + M.gravity * TICK_DT * 0.5);
    expect(s.p.airTicks).toBe(200);
  });

  it('hurts on a landing faster than the damage speed', () => {
    const s = drop(10);
    expect(runUntil(s, 120, (ev) => ev.landed)).toBeGreaterThan(0);
    const { ev, p } = s;
    expect(ev.landSpeed).toBeGreaterThan(M.fallDamageSpeed);
    expect(ev.damaged).toBe((ev.landSpeed - M.fallDamageSpeed) * M.fallDamageScale);
    expect(ev.eliminated).toBe(false);
    expect(p.health).toBe(M.maxHealth - ev.damaged);
    expect(p.damageTicks).toBe(1);
    expect(p.airTicks).toBe(0);
    expect(p.fallSpeed).toBe(0);
    expect(p.vel.y).toBe(0);
    expect(p.pos.y).toBe(0);
  });

  it('lands unhurt from a few metres, and a tiny drop is no landing at all', () => {
    const s = drop(3);
    expect(runUntil(s, 120, (ev) => ev.landed)).toBeGreaterThan(0);
    expect(s.ev.landSpeed).toBeGreaterThan(5);
    expect(s.ev.landSpeed).toBeLessThan(M.fallDamageSpeed);
    expect(s.ev.damaged).toBe(0);
    expect(s.p.health).toBe(M.maxHealth);
    const tiny = drop(0.05);
    expect(runUntil(tiny, 60, (ev) => ev.landed)).toBe(-1);
    expect(tiny.p.onGround).toBe(true);
  });

  it('counts a touchdown as a landing after the minimum air time', () => {
    const landAir = moveLimits(M).landAir;
    for (const [air, lands] of [
      [landAir - 1, false],
      [landAir, true],
    ] as const) {
      const s = drop(0.001);
      s.p.airTicks = air;
      expect(step(s).landed, `${air} air ticks`).toBe(lands);
      expect(s.p.onGround).toBe(true);
      expect(s.p.airTicks).toBe(0);
    }
  });

  it('restarts the footstep phase on landing', () => {
    const still = drop(3);
    expect(runUntil(still, 120, (ev) => ev.landed)).toBeGreaterThan(0);
    // 0.35 strides, then eased towards the nearest whole stride in the same tick
    expect(still.p.stride).toBe(0.35 * Math.exp(-8 * TICK_DT));
    const walking = drop(3);
    walking.c.moveZ = 1;
    expect(runUntil(walking, 120, (ev) => ev.landed)).toBeGreaterThan(0);
    expect(walking.p.stride).toBe(0.35 + (walking.p.speed * TICK_DT) / M.strideWalk);
  });

  it('saturates the air timers, and a landing at terminal speed eliminates', () => {
    const s = drop(300);
    run(s, 300);
    expect(s.p.onGround).toBe(false);
    expect(s.p.airTicks).toBe(TIMER_SPENT);
    expect(s.p.coyoteTicks).toBe(TIMER_SPENT);
    expect(runUntil(s, 1000, (ev) => ev.landed)).toBeGreaterThan(0);
    expect(s.ev.landSpeed).toBe(M.maxFallSpeed + M.gravity * TICK_DT * 0.5);
    expect(s.ev.eliminated).toBe(true);
    expect(s.p.alive).toBe(false);
    expect(s.p.health).toBe(0);
  });
});

describe('sea rescue', () => {
  /** A player walking off the default world's quay (x = 30) with `health` left. */
  function walkOff(health = M.maxHealth): Sim {
    const s = sim(createWorld(), 27, 0, 0, FACE_PX);
    damagePlayer(s.p, M.maxHealth - health);
    s.c.moveZ = 1;
    return s;
  }

  it('puts the player back on the last safe spot, with rescue damage', () => {
    const s = walkOff();
    expect(runUntil(s, 600, (ev) => ev.rescued)).toBeGreaterThan(0);
    const { ev, p, w } = s;
    expect(ev.damaged).toBe(M.rescueDamage);
    expect(ev.eliminated).toBe(false);
    expect(p.health).toBe(M.maxHealth - M.rescueDamage);
    expect(p.pos).toEqual(p.lastSafe);
    // safe spots end 1.2 m short of the quay edge
    expect(p.lastSafe.x).toBeLessThanOrEqual(w.quayX - 1.2);
    expect(p.lastSafe.x).toBeGreaterThan(w.quayX - 1.2 - M.walkSpeed * TICK_DT);
    expect(p.lastSafe.y).toBe(0);
    expect(p.vel).toEqual({ x: 0, y: 0, z: 0 });
    expect(p.onGround).toBe(true);
    expect(p.yaw).toBe(FACE_PX);
  });

  it('eliminates when the rescue damage takes the last of the health', () => {
    const s = walkOff(10);
    expect(runUntil(s, 600, (ev) => ev.rescued)).toBeGreaterThan(0);
    expect(s.ev.eliminated).toBe(true);
    expect(s.ev.damaged).toBe(M.rescueDamage);
    expect(s.p.health).toBe(0);
    expect(s.p.alive).toBe(false);
  });
});

describe('health', () => {
  it('applies damage only in play, without protection, for amounts above 0', () => {
    const p = sim().p;
    for (const amount of [0, -5, Number.NaN])
      expect(damagePlayer(p, amount), `${amount}`).toBe(false);
    expect(p.health).toBe(M.maxHealth);
    expect(p.damageTicks).toBe(DAMAGE_TICKS_MAX);
    p.invulnerable = true;
    expect(damagePlayer(p, 10)).toBe(false);
    expect(p.health).toBe(M.maxHealth);
    p.invulnerable = false;
    expect(damagePlayer(p, 30)).toBe(true);
    expect(p.health).toBe(M.maxHealth - 30);
    expect(p.damageTicks).toBe(0);
    p.sprinting = true;
    expect(damagePlayer(p, 500)).toBe(true);
    expect(p.health).toBe(0);
    expect(p.alive).toBe(false);
    expect(p.sprinting).toBe(false);
    expect(damagePlayer(p, 10)).toBe(false);
    expect(p.health).toBe(0);
  });

  it('ignores fall damage while protected', () => {
    const s = drop(10);
    s.p.invulnerable = true;
    expect(runUntil(s, 120, (ev) => ev.landed)).toBeGreaterThan(0);
    expect(s.ev.landSpeed).toBeGreaterThan(M.fallDamageSpeed);
    expect(s.ev.damaged).toBe(0);
    expect(s.p.health).toBe(M.maxHealth);
  });

  it('regenerates after the delay, up to max health, and a new hit restarts the delay', () => {
    const s = sim();
    const p = s.p;
    const regen = moveLimits(M).regen;
    damagePlayer(p, 30);
    for (let i = 1; i < regen; i++) {
      step(s);
      expect(p.health, `tick ${i}`).toBe(70);
    }
    step(s);
    expect(p.health).toBe(70 + M.regenRate * TICK_DT);
    run(s, 300);
    expect(p.health).toBe(M.maxHealth);
    damagePlayer(p, 5);
    run(s, regen - 1);
    expect(p.health).toBe(95);
    step(s);
    expect(p.health).toBe(95 + M.regenRate * TICK_DT);
  });

  it('saturates the since-damage counter', () => {
    const s = sim();
    step(s);
    expect(s.p.damageTicks).toBe(DAMAGE_TICKS_MAX);
  });
});

describe('out of play', () => {
  /** An eliminated player at `x` on the ground of `w`. */
  function out(w: World = field(), x = 0, t: Tuning = DEFAULT_TUNING): Sim {
    const s = sim(w, x, 0, 0, 0, t);
    damagePlayer(s.p, 1000);
    return s;
  }

  it('ignores input: the body slides to a stop, the view and eye hold still, no jumps', () => {
    const s = out();
    s.p.vel.x = 5;
    s.p.eye = 1.2;
    s.c.moveZ = 1;
    s.c.yaw = 2;
    s.c.pitch = 1;
    s.c.buttons = Btn.JUMP | Btn.SPRINT | Btn.CROUCH;
    expect(step(s).jumped).toBe(false);
    expect(s.p.vel.x).toBe(5 * Math.exp(-M.outDrag * TICK_DT));
    expect(s.p.vel.y).toBe(0);
    expect(s.p.vel.z).toBe(0);
    expect(s.p.onGround).toBe(true);
    expect(s.p.speed).toBe(0);
    expect(s.p.sprinting).toBe(false);
    expect(s.p.crouching).toBe(false);
    expect(s.p.yaw).toBe(0);
    expect(s.p.pitch).toBe(0);
    expect(s.p.eye).toBe(1.2);
    run(s, 300);
    expect(Math.abs(s.p.vel.x)).toBeLessThan(1e-9);
    // 5 m/s decaying by r per tick slides 5 dt (r + r² + …) = 5 dt r / (1 - r)
    const r = Math.exp(-M.outDrag * TICK_DT);
    expect(s.p.pos.x).toBeCloseTo((5 * TICK_DT * r) / (1 - r), 6);
    expect(s.p.health).toBe(0);
    expect(s.p.alive).toBe(false);
    expect(s.p.damageTicks).toBe(0);
  });

  it('holds the body one metre under sea level over open water', () => {
    const w = createWorld();
    const s = out(w, 35);
    run(s, 120);
    expect(s.p.pos.y).toBe(w.seaY - 1);
    expect(s.p.vel.y).toBe(0);
  });

  it('keeps sliding without out-of-play drag', () => {
    const s = out(field(), 0, { ...DEFAULT_TUNING, move: { ...M, outDrag: 0 } });
    s.p.vel.x = 5;
    run(s, 60);
    expect(s.p.vel.x).toBe(5);
    expect(s.p.pos.x).toBeCloseTo(5, 9);
  });

  it('moves the body as a capsule of the out-of-play height', () => {
    // a beam from 0.7 m to 3 m up: the default 0.6 m body slides under it, a 1 m one stops
    const slide = (outHeight: number) => {
      const w = field();
      w.addBox([0.5, 0.7, -2], [1.5, 3, 2]);
      const s = out(w, -1, { ...DEFAULT_TUNING, move: { ...M, outHeight } });
      s.p.vel.x = 20;
      run(s, 120);
      return s.p.pos.x;
    };
    expect(slide(M.outHeight)).toBeGreaterThan(1.5 + M.radius);
    expect(slide(1)).toBeLessThanOrEqual(0.5 - M.radius + 1e-9);
  });
});

describe('events', () => {
  it('creates and clears movement events', () => {
    const ev = createMoveEvents();
    expect(ev).toEqual({
      jumped: false,
      landed: false,
      landSpeed: 0,
      footstep: false,
      damaged: 0,
      rescued: false,
      eliminated: false,
    });
    Object.assign(ev, { jumped: true, landed: true, landSpeed: 3, footstep: true, damaged: 4 });
    Object.assign(ev, { rescued: true, eliminated: true });
    clearMoveEvents(ev);
    expect(ev).toEqual(createMoveEvents());
  });

  it('clears and fills only the movement fields of a step-events object', () => {
    const s = sim();
    const ev = createStepEvents();
    ev.dry = true;
    ev.jumped = true;
    ev.landSpeed = 5;
    ev.footstep = true;
    stepPlayer(s.w, s.p, s.c, s.t, ev);
    expect(ev.dry).toBe(true);
    expect(ev.jumped).toBe(false);
    expect(ev.landSpeed).toBe(0);
    expect(ev.footstep).toBe(false);
  });

  it('reports speed as the horizontal speed of the velocity', () => {
    expect(horizontalSpeed({ x: 3, y: 100, z: 4 })).toBe(5);
    const s = speedFor(0.5, 0.7, Btn.SPRINT);
    s.c.buttons = Btn.JUMP;
    for (let i = 0; i < 30; i++) {
      step(s);
      expect(s.p.speed).toBe(horizontalSpeed(s.p.vel));
    }
  });
});
