// The player state (packages/sim/src/saltline/state.ts): creation, respawn, deep copy, step
// events and the own-state snapshot block. The block must round-trip exactly, because a client
// rewinds to it and replays its commands: any difference would show up as a misprediction.
import { describe, expect, it } from 'vitest';
import {
  DAMAGE_TICKS_MAX,
  DEFAULT_MOVE_TUNING,
  damagePlayer,
  horizontalSpeed,
  stepPlayer,
  TIMER_SPENT,
} from '../../src/saltline/player.ts';
import { Rng } from '../../src/saltline/rng.ts';
import {
  clearStepEvents,
  copyPlayerState,
  createPlayerState,
  createStepEvents,
  MOVE_STATE_BYTES,
  PLAYER_STATE_BYTES,
  type PlayerState,
  readPlayerState,
  resetPlayer,
  type StepEvents,
  writePlayerState,
} from '../../src/saltline/state.ts';
import { DEFAULT_TUNING, type Tuning } from '../../src/saltline/tuning.ts';
import { Btn, createCommand } from '../../src/saltline/types.ts';
import {
  createWeaponEvents,
  createWeaponState,
  Slot,
  stepWeapon,
  WEAPON_STATE_BYTES,
  WeaponPhase,
  writeWeaponState,
} from '../../src/saltline/weapons.ts';
import { createWorld } from '../../src/saltline/world.ts';

const T = DEFAULT_TUNING;
const M = DEFAULT_MOVE_TUNING;
/** Filler around an encoded block, to catch writes outside it. */
const SENTINEL = 0xa5;
/** Facing +x. */
const FACE_PX = -Math.PI / 2;

/** Writes `p` at `offset` into sentinel-filled bytes with `after` spare bytes past the block. */
function encode(p: PlayerState, offset = 0, after = 0): { bytes: Uint8Array; end: number } {
  const bytes = new Uint8Array(offset + PLAYER_STATE_BYTES + after).fill(SENTINEL);
  const end = writePlayerState(new DataView(bytes.buffer), offset, p);
  return { bytes, end };
}

/** Reads a block into a fresh state that takes yaw, pitch and maxHealth (not sent) from `like`. */
function decode(bytes: Uint8Array, offset = 0, like?: PlayerState): PlayerState {
  const q = createPlayerState(T);
  if (like) {
    q.yaw = like.yaw;
    q.pitch = like.pitch;
    q.maxHealth = like.maxHealth;
  }
  expect(readPlayerState(new DataView(bytes.buffer), offset, q)).toBe(offset + PLAYER_STATE_BYTES);
  return q;
}

/** write → read → write: the state reads back equal (−0 included) and re-encodes byte for byte. */
function expectRoundTrip(p: PlayerState, label: string, offset = 3): void {
  const a = encode(p, offset, 5);
  expect(a.end, label).toBe(offset + PLAYER_STATE_BYTES);
  const q = decode(a.bytes, offset, p);
  expect(q, label).toEqual(p);
  const b = encode(q, offset, 5);
  expect(b.bytes, label).toEqual(a.bytes);
}

/** A player and its weapon stepped through a scripted session, as the server steps them. */
function session(
  visit: (p: PlayerState, ev: StepEvents, tick: number) => void,
  ticks = 900,
  t: Tuning = T,
): void {
  // the default world: a quay edge at x = 30 with the sea beyond it
  const w = createWorld();
  w.addBox([14, 0, -1], [15, 1.3, 1]);
  const p = createPlayerState(t);
  resetPlayer(p, 10, 0, 0, FACE_PX, t);
  const c = createCommand();
  const ev = createStepEvents();
  const rng = new Rng();
  for (let tick = 1; tick <= ticks; tick++) {
    c.seq = tick;
    c.yaw = FACE_PX + 0.3 * Math.sin(tick / 40);
    c.pitch = 0.4 * Math.sin(tick / 25);
    c.moveX = 0;
    c.moveZ = 1;
    let b = 0;
    if (tick <= 100) {
      b |= Btn.SPRINT;
      if (tick === 30) b |= Btn.JUMP;
      if (tick >= 50 && tick < 70) b |= Btn.ATTACK;
      if (tick >= 60 && tick < 90) b |= Btn.ADS;
    } else if (tick <= 160) {
      if (tick === 101) b |= Btn.RELOAD;
      if (tick >= 110 && tick < 150) b |= Btn.CROUCH;
      c.moveX = tick < 130 ? 0.5 : -0.5;
      c.moveZ = -1;
    } else if (tick <= 220) {
      if (tick === 161) b |= Btn.SLOT2;
      if (tick === 190 || tick === 200 || tick === 210) b |= Btn.ATTACK;
      c.moveZ = 0;
    } else if (tick <= 600) {
      b |= Btn.SPRINT;
    } else if (tick <= 760) {
      c.moveZ = 1;
      b |= Btn.JUMP | Btn.SPRINT;
    } else {
      b |= tick % 50 < 10 ? Btn.JUMP : 0;
      c.moveX = Math.sin(tick / 15);
    }
    c.buttons = b;
    if (tick === 560 && p.alive) damagePlayer(p, 1000);
    if (tick === 700) {
      resetPlayer(p, 0, 0, 5, FACE_PX, t);
      p.invulnerable = true;
    }
    if (tick === 790) p.invulnerable = false;
    rng.seed(0xc0ffee, 1, c.seq);
    stepPlayer(w, p, c, t, ev);
    stepWeapon(p, c, t, rng, ev);
    visit(p, ev, tick);
  }
}

describe('own-state block', () => {
  it('has a fixed size that fits the snapshot frame', () => {
    expect(MOVE_STATE_BYTES).toBe(111);
    expect(PLAYER_STATE_BYTES).toBe(MOVE_STATE_BYTES + WEAPON_STATE_BYTES);
    // protocol.ts MAX_OWN_STATE_BYTES: the snapshot frames the block with a u8 length
    expect(PLAYER_STATE_BYTES).toBeLessThanOrEqual(255);
  });

  it('round-trips every state of a session byte for byte', () => {
    const seen = {
      air: 0,
      crouching: 0,
      sprinting: 0,
      rescued: 0,
      sliding: 0,
      invulnerable: 0,
      sidearm: 0,
      reload: 0,
      attacks: 0,
      hurt: 0,
    };
    session((p, ev, tick) => {
      expectRoundTrip(p, `tick ${tick}`);
      if (p.alive && !p.onGround) seen.air++;
      if (p.crouching) seen.crouching++;
      if (p.sprinting) seen.sprinting++;
      if (ev.rescued) seen.rescued++;
      if (!p.alive && p.speed === 0 && horizontalSpeed(p.vel) > 0) seen.sliding++;
      if (p.invulnerable) seen.invulnerable++;
      if (p.weapon.slot === Slot.SIDEARM) seen.sidearm++;
      if (p.weapon.action === WeaponPhase.RELOAD) seen.reload++;
      seen.attacks += ev.attackCount;
      if (p.damageTicks < DAMAGE_TICKS_MAX && p.health < p.maxHealth) seen.hurt++;
    });
    for (const [what, count] of Object.entries(seen)) expect(count, what).toBeGreaterThan(0);
  });

  it('round-trips limits, negative zeros and every combination of flags', () => {
    const p = createPlayerState(T);
    resetPlayer(p, -0, 1e300, -1e-300, 0, T);
    p.vel.x = -0;
    p.vel.y = Number.MIN_VALUE;
    p.vel.z = -12345.678;
    p.eye = M.crouchEye;
    p.health = 0.1 + 0.2;
    p.fallSpeed = 40.175;
    p.stride = 123456.789;
    p.lastSafe.x = -0;
    p.lastSafe.y = -0.5;
    p.lastSafe.z = Number.MAX_VALUE;
    p.damageTicks = DAMAGE_TICKS_MAX;
    p.coyoteTicks = TIMER_SPENT;
    p.jumpTicks = TIMER_SPENT;
    p.airTicks = TIMER_SPENT;
    p.buttons = 0xff;
    for (let bits = 0; bits < 64; bits++) {
      p.onGround = (bits & 1) !== 0;
      p.crouching = (bits & 2) !== 0;
      p.sprinting = (bits & 4) !== 0;
      p.alive = (bits & 8) !== 0;
      p.invulnerable = (bits & 16) !== 0;
      p.speed = (bits & 32) !== 0 ? 0 : horizontalSpeed(p.vel);
      expectRoundTrip(p, `flags ${bits}`);
    }
    const q = decode(encode(p).bytes, 0, p);
    expect(Object.is(q.pos.x, -0)).toBe(true);
    expect(Object.is(q.vel.x, -0)).toBe(true);
    expect(Object.is(q.lastSafe.x, -0)).toBe(true);
    p.damageTicks = 0;
    p.coyoteTicks = 0;
    p.jumpTicks = 0;
    p.airTicks = 0;
    p.buttons = 0;
    expectRoundTrip(p, 'zero counters');
  });

  it('sends speed as a flag: 0, or else the horizontal speed of the velocity', () => {
    const p = createPlayerState(T);
    p.vel.x = 3;
    p.vel.y = 7;
    p.vel.z = -4;
    p.speed = 0;
    expect(decode(encode(p).bytes).speed).toBe(0);
    p.speed = horizontalSpeed(p.vel);
    expect(decode(encode(p).bytes).speed).toBe(5);
  });

  it('leaves yaw, pitch and max health alone on read', () => {
    const p = createPlayerState(T);
    p.yaw = 2;
    p.pitch = -1;
    p.maxHealth = 250;
    const q = createPlayerState(T);
    q.yaw = 0.5;
    q.pitch = 0.25;
    q.maxHealth = 150;
    readPlayerState(new DataView(encode(p).bytes.buffer), 0, q);
    expect([q.yaw, q.pitch, q.maxHealth]).toEqual([0.5, 0.25, 150]);
  });

  it('lays the block out as documented, at any offset, touching nothing around it', () => {
    const p = createPlayerState(T);
    resetPlayer(p, 1.5, 2.5, 3.5, 0, T);
    p.vel.x = 4.5;
    p.vel.y = 5.5;
    p.vel.z = 6.5;
    p.eye = 7.5;
    p.health = 8.5;
    p.fallSpeed = 9.5;
    p.stride = 10.5;
    p.lastSafe.x = 11.5;
    p.lastSafe.y = 12.5;
    p.lastSafe.z = 13.5;
    p.damageTicks = 0x1234;
    p.coyoteTicks = 7;
    p.jumpTicks = 8;
    p.airTicks = 9;
    p.buttons = Btn.JUMP | Btn.ATTACK;
    p.sprinting = true;
    p.invulnerable = true;
    p.speed = 0;
    const off = 5;
    const { bytes, end } = encode(p, off, 4);
    expect(end).toBe(off + PLAYER_STATE_BYTES);
    const v = new DataView(bytes.buffer);
    const f64 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96].map((o) =>
      v.getFloat64(off + o, true),
    );
    expect(f64).toEqual([1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5, 12.5, 13.5]);
    expect(v.getUint16(off + 104, true)).toBe(0x1234);
    expect([106, 107, 108, 109].map((o) => v.getUint8(off + o))).toEqual([7, 8, 9, 17]);
    // onGround 1 | sprinting 4 | alive 8 | invulnerable 16 | speed 0 32
    expect(v.getUint8(off + 110)).toBe(1 | 4 | 8 | 16 | 32);
    const weapon = new Uint8Array(WEAPON_STATE_BYTES);
    writeWeaponState(new DataView(weapon.buffer), 0, p.weapon);
    expect(bytes.subarray(off + MOVE_STATE_BYTES, end)).toEqual(weapon);
    expect([...bytes.subarray(0, off), ...bytes.subarray(end)]).toEqual(Array(9).fill(SENTINEL));
  });
});

describe('player state', () => {
  it('starts in play at the origin with full health and spent timers', () => {
    const t = { ...T, move: { ...M, maxHealth: 150 } };
    const p = createPlayerState(t);
    expect(p).toEqual({
      pos: { x: 0, y: 0, z: 0 },
      vel: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      onGround: true,
      crouching: false,
      sprinting: false,
      speed: 0,
      eye: M.standEye,
      health: 150,
      maxHealth: 150,
      alive: true,
      invulnerable: false,
      buttons: 0,
      coyoteTicks: TIMER_SPENT,
      jumpTicks: TIMER_SPENT,
      airTicks: 0,
      fallSpeed: 0,
      stride: 0,
      damageTicks: DAMAGE_TICKS_MAX,
      lastSafe: { x: 0, y: 0, z: 0 },
      weapon: createWeaponState(t.weapons),
    });
  });

  it('respawns like a new player at the spawn point, keeping the held buttons', () => {
    const fresh = createPlayerState(T);
    resetPlayer(fresh, 4, 1, -6, 1.25, T);
    let respawned = 0;
    session((p, _ev, tick) => {
      if (tick % 150 !== 0) return;
      const buttons = p.buttons;
      // the weapon keeps its held buttons too, except attack (resetWeapon)
      const prevButtons = p.weapon.prevButtons & ~Btn.ATTACK;
      resetPlayer(p, 4, 1, -6, 1.25, T);
      expect(p, `tick ${tick}`).toEqual({
        ...fresh,
        buttons,
        weapon: { ...fresh.weapon, prevButtons },
      });
      respawned++;
    });
    expect(respawned).toBe(6);
    expect(fresh.lastSafe).toEqual({ x: 4, y: 1, z: -6 });
    expect(fresh.lastSafe).not.toBe(fresh.pos);
  });

  it('copies deeply, without sharing objects', () => {
    let copies = 0;
    session((p, _ev, tick) => {
      if (tick % 50 !== 0) return;
      const q = copyPlayerState(createPlayerState(T), p);
      expect(q, `tick ${tick}`).toEqual(p);
      expect(q.pos).not.toBe(p.pos);
      expect(q.vel).not.toBe(p.vel);
      expect(q.lastSafe).not.toBe(p.lastSafe);
      expect(q.weapon).not.toBe(p.weapon);
      copies++;
    });
    expect(copies).toBe(18);
    const a = createPlayerState(T);
    const b = copyPlayerState(createPlayerState(T), a);
    a.pos.x = 1;
    a.vel.y = 2;
    a.lastSafe.z = 3;
    a.weapon.primaryAmmo = 0;
    expect([b.pos.x, b.vel.y, b.lastSafe.z]).toEqual([0, 0, 0]);
    expect(b.weapon.primaryAmmo).toBe(createWeaponState(T.weapons).primaryAmmo);
  });
});

describe('step events', () => {
  it('holds the movement and weapon fields, and clears both', () => {
    const ev = createStepEvents();
    const { attacks, ...weapon } = createWeaponEvents();
    expect(ev).toMatchObject(weapon);
    expect(ev.attacks).toHaveLength(attacks.length);
    Object.assign(ev, { jumped: true, landed: true, landSpeed: 3, footstep: true, damaged: 4 });
    Object.assign(ev, { rescued: true, eliminated: true, attackCount: 2, kickPitch: 0.1 });
    Object.assign(ev, { kickYaw: 0.2, dry: true, reloadStarted: true, reloadSeated: true });
    Object.assign(ev, { reloadDone: true, switchStarted: true, drawStarted: true });
    clearStepEvents(ev);
    expect(ev).toEqual(createStepEvents());
  });
});
