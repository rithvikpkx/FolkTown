// The weapon step (weapons.ts): cadence, magazines and reloads, the semi-automatic buffer, the
// sprint lockout, switching, recoil and its spring, the spread cone, the seeded draws and the
// snapshot codec. Tick numbers count from 1 (the first step of a fresh rig); timings were derived
// from Saltline's hands.js numbers on the 60 Hz tick and 1/64-tick subtick grid.
import { describe, expect, it } from 'vitest';
import { createRay } from '../../src/saltline/hitbox.ts';
import { Rng } from '../../src/saltline/rng.ts';
import {
  createPlayerState,
  createStepEvents,
  type PlayerState,
  type StepEvents,
} from '../../src/saltline/state.ts';
import { DEFAULT_TUNING, type Tuning } from '../../src/saltline/tuning.ts';
import { Btn, type Command, createCommand } from '../../src/saltline/types.ts';
import {
  type AttackEvent,
  aimRay,
  clearWeaponEvents,
  copyWeaponState,
  createWeaponEvents,
  createWeaponState,
  createWeaponTuning,
  currentAmmo,
  currentReserve,
  DEFAULT_WEAPON_TUNING,
  MAX_ATTACKS_PER_TICK,
  readWeaponState,
  resetWeapon,
  Slot,
  SUBTICKS,
  stepWeapon,
  swapButton,
  UNLIMITED,
  WEAPON_STATE_BYTES,
  WeaponPhase,
  type WeaponState,
  type WeaponTuning,
  weaponDef,
  writeWeaponState,
} from '../../src/saltline/weapons.ts';

const SEED = 0xc0ffee;
/** The primary's resting hip spread on the 1/262144 rad grid (0.0125 rounded). */
const REST_SPREAD = 3277 / 262144;
const SPRING_STEP = 1 / 65536;

interface Rig {
  p: PlayerState;
  c: Command;
  ev: StepEvents;
  rng: Rng;
  t: Tuning;
  pid: number;
  tick: number;
}

function rig(t: Tuning = DEFAULT_TUNING, pid = 3): Rig {
  return {
    p: createPlayerState(t),
    c: createCommand(),
    ev: createStepEvents(),
    rng: new Rng(),
    t,
    pid,
    tick: 0,
  };
}

/** One tick with `buttons` held, seeded as the server and prediction seed it. */
function step(r: Rig, buttons = 0): StepEvents {
  r.tick++;
  r.c.seq = r.tick;
  r.c.buttons = buttons;
  r.rng.seed(SEED, r.pid, r.c.seq);
  stepWeapon(r.p, r.c, r.t, r.rng, r.ev);
  return r.ev;
}

/** Steps `n` ticks with `buttons(tick)` held and lists the tick of every attack. */
function attackTicks(r: Rig, n: number, buttons: (tick: number) => number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const ev = step(r, buttons(r.tick + 1));
    for (let k = 0; k < ev.attackCount; k++) out.push(r.tick);
  }
  return out;
}

/** Default tuning with some weapon numbers changed. */
function tuning(edit: (w: WeaponTuning) => void): Tuning {
  const weapons = createWeaponTuning();
  edit(weapons);
  return { move: DEFAULT_TUNING.move, weapons };
}

/** Tuning without any spread, so an attack goes exactly along the aim. */
function noSpread(w: WeaponTuning): void {
  for (const d of [w.primary, w.sidearm]) {
    d.spreadHip = 0;
    d.spreadAds = 0;
    d.spreadMoveHip = 0;
    d.spreadMoveAds = 0;
    d.spreadBloomHip = 0;
    d.spreadBloomAds = 0;
    d.spreadAir = 0;
    d.spreadCrouch = 0;
  }
}

function attackAt(ev: StepEvents, i: number): AttackEvent {
  expect(i).toBeLessThan(ev.attackCount);
  return ev.attacks[i] as AttackEvent;
}

/** Ticks at which `flag` was set, over `n` ticks of `buttons(tick)`. */
function flagTicks(
  r: Rig,
  n: number,
  buttons: (tick: number) => number,
  flag: (ev: StepEvents) => boolean,
): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (flag(step(r, buttons(r.tick + 1)))) out.push(r.tick);
  return out;
}

/** Small deterministic generator for test inputs (mulberry32), independent of rng.ts. */
function inputRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** One tick of everything the weapon reads from the player and the command. */
interface Input {
  buttons: number;
  sprinting: boolean;
  crouching: boolean;
  onGround: boolean;
  alive: boolean;
  vx: number;
  vz: number;
  yaw: number;
  pitch: number;
  eye: number;
}

/**
 * Varied play: held attack runs, aiming, reload presses, weapon swaps, sprinting, crouching,
 * jumps, movement, view changes and short spells out of play.
 */
function randomInputs(n: number, seed: number): Input[] {
  const rnd = inputRng(seed);
  const out: Input[] = [];
  let buttons = 0;
  let sprinting = false;
  let crouching = false;
  let yaw = 0;
  let pitch = 0;
  for (let i = 0; i < n; i++) {
    buttons &= ~(Btn.RELOAD | Btn.SLOT1 | Btn.SLOT2);
    if (rnd() < 0.08) buttons ^= Btn.ATTACK;
    if (rnd() < 0.04) buttons ^= Btn.ADS;
    if (rnd() < 0.02) buttons |= Btn.RELOAD;
    if (rnd() < 0.012) buttons |= rnd() < 0.5 ? Btn.SLOT1 : Btn.SLOT2;
    if (rnd() < 0.03) sprinting = !sprinting;
    if (rnd() < 0.03) crouching = !crouching;
    yaw += (rnd() - 0.5) * 0.4;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + (rnd() - 0.5) * 0.2));
    const speed = sprinting ? 7 : rnd() * 5;
    const heading = rnd() * Math.PI * 2;
    out.push({
      buttons,
      sprinting,
      crouching,
      onGround: rnd() > 0.1,
      alive: i % 170 < 160,
      vx: Math.cos(heading) * speed,
      vz: Math.sin(heading) * speed,
      yaw,
      pitch,
      eye: crouching ? 1.05 : 1.68,
    });
  }
  return out;
}

function apply(r: Rig, i: Input): StepEvents {
  const p = r.p;
  p.sprinting = i.sprinting;
  p.crouching = i.crouching;
  p.onGround = i.onGround;
  p.alive = i.alive;
  p.vel.x = i.vx;
  p.vel.z = i.vz;
  p.yaw = i.yaw;
  p.pitch = i.pitch;
  p.eye = i.eye;
  return step(r, i.buttons);
}

/** A plain copy of the weapon events, for comparing runs. */
function record(ev: StepEvents): unknown {
  return {
    attacks: ev.attacks.slice(0, ev.attackCount).map((a) => ({
      weapon: a.weapon,
      seq: a.seq,
      origin: { ...a.origin },
      dir: { ...a.dir },
    })),
    kickPitch: ev.kickPitch,
    kickYaw: ev.kickYaw,
    dry: ev.dry,
    reloadStarted: ev.reloadStarted,
    reloadSeated: ev.reloadSeated,
    reloadDone: ev.reloadDone,
    switchStarted: ev.switchStarted,
    drawStarted: ev.drawStarted,
  };
}

function roundTrip(w: WeaponState, offset = 0): WeaponState {
  const view = new DataView(new ArrayBuffer(offset + WEAPON_STATE_BYTES + 4));
  expect(writeWeaponState(view, offset, w)).toBe(offset + WEAPON_STATE_BYTES);
  const out = createWeaponState(createWeaponTuning());
  expect(readWeaponState(view, offset, out)).toBe(offset + WEAPON_STATE_BYTES);
  return out;
}

describe('weapon tuning', () => {
  it("has the original's numbers", () => {
    const t = DEFAULT_WEAPON_TUNING;
    expect(t.primary).toMatchObject({
      magSize: 30,
      reserve: 150,
      rpm: 720,
      damage: 26,
      range: 300,
      auto: true,
    });
    expect(t.sidearm).toMatchObject({
      magSize: 15,
      reserve: UNLIMITED,
      rpm: 420,
      damage: 34,
      range: 120,
      auto: false,
    });
    expect(t.headMultiplier).toBe(2.2);
    expect(t.semiBuffer).toBe(0.13);
    expect(t.sprintLockout).toBe(0.45);
    expect(t.recoilKeep).toBe(0.35);
    expect(t.maxAttacksPerTick).toBe(MAX_ATTACKS_PER_TICK);
    expect(DEFAULT_TUNING.weapons).toBe(DEFAULT_WEAPON_TUNING);
  });

  it('is frozen, weapon definitions included; createWeaponTuning returns fresh copies', () => {
    expect(Object.isFrozen(DEFAULT_WEAPON_TUNING)).toBe(true);
    expect(Object.isFrozen(DEFAULT_WEAPON_TUNING.primary)).toBe(true);
    expect(Object.isFrozen(DEFAULT_WEAPON_TUNING.sidearm)).toBe(true);
    const a = createWeaponTuning();
    expect(a).toEqual(DEFAULT_WEAPON_TUNING);
    a.primary.rpm = 1;
    expect(createWeaponTuning().primary.rpm).toBe(720);
  });

  it('weaponDef picks the definition by slot', () => {
    expect(weaponDef(DEFAULT_WEAPON_TUNING, Slot.PRIMARY)).toBe(DEFAULT_WEAPON_TUNING.primary);
    expect(weaponDef(DEFAULT_WEAPON_TUNING, Slot.SIDEARM)).toBe(DEFAULT_WEAPON_TUNING.sidearm);
  });
});

describe('weapon state', () => {
  it('spawns with full magazines and the primary ready', () => {
    const w = createWeaponState(DEFAULT_WEAPON_TUNING);
    expect(w.slot).toBe(Slot.PRIMARY);
    expect(w.action).toBe(WeaponPhase.READY);
    expect(w.phase).toBe(WeaponPhase.READY);
    expect([w.primaryAmmo, w.primaryReserve, w.sidearmAmmo, w.sidearmReserve]).toEqual([
      30,
      150,
      15,
      UNLIMITED,
    ]);
    expect(currentAmmo(w)).toBe(30);
    expect(currentReserve(w)).toBe(150);
    expect(w.spread).toBe(REST_SPREAD);
    expect(w.sinceAttack).toBe(255);
  });

  it('resetWeapon restores spawn state and keeps the held buttons except attack', () => {
    const r = rig();
    for (let i = 0; i < 40; i++) step(r, Btn.ATTACK | Btn.ADS);
    step(r, Btn.SLOT2 | Btn.ATTACK | Btn.ADS);
    const w = r.p.weapon;
    expect(w.action).toBe(WeaponPhase.HOLSTER);
    resetWeapon(w, DEFAULT_WEAPON_TUNING);
    const fresh = createWeaponState(DEFAULT_WEAPON_TUNING);
    expect(w.prevButtons).toBe(Btn.SLOT2 | Btn.ADS);
    expect({ ...w, prevButtons: 0 }).toEqual(fresh);
  });

  it('copyWeaponState copies every field', () => {
    const r = rig();
    for (const input of randomInputs(300, 11)) apply(r, input);
    const copy = copyWeaponState(createWeaponState(DEFAULT_WEAPON_TUNING), r.p.weapon);
    expect(copy).toEqual(r.p.weapon);
    expect(copy).not.toBe(r.p.weapon);
  });

  it('createWeaponEvents preallocates the attack buffer; clearWeaponEvents empties it', () => {
    const ev = createWeaponEvents();
    expect(ev.attacks).toHaveLength(MAX_ATTACKS_PER_TICK);
    const first = ev.attacks[0];
    ev.attackCount = 2;
    ev.kickPitch = 1;
    ev.dry = true;
    ev.drawStarted = true;
    clearWeaponEvents(ev);
    expect(ev).toMatchObject({ attackCount: 0, kickPitch: 0, dry: false, drawStarted: false });
    expect(ev.attacks[0]).toBe(first);
  });
});

describe('primary', () => {
  it('attacks every 5 ticks (720/min) while held; the second attack comes 4 ticks after the first', () => {
    const r = rig();
    expect(attackTicks(r, 60, () => Btn.ATTACK)).toEqual([
      1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60,
    ]);
    expect(r.p.weapon.primaryAmmo).toBe(17);
  });

  it('keeps the same cadence after resting (the cooldown rests just below zero)', () => {
    const r = rig();
    for (let i = 0; i < 10; i++) step(r, 0);
    expect(r.p.weapon.cooldown).toBe(-4);
    expect(attackTicks(r, 20, () => Btn.ATTACK)).toEqual([11, 15, 20, 25, 30]);
  });

  it('empties the magazine, reports one dry attack, reloads from empty automatically, resumes', () => {
    const r = rig();
    const attacks: number[] = [];
    const log: Record<string, number[]> = { dry: [], started: [], seated: [], done: [] };
    let seatedState: number[] = [];
    for (let i = 0; i < 340; i++) {
      const ev = step(r, Btn.ATTACK);
      for (let k = 0; k < ev.attackCount; k++) attacks.push(r.tick);
      if (ev.dry) log.dry?.push(r.tick);
      if (ev.reloadStarted) log.started?.push(r.tick);
      if (ev.reloadSeated) {
        log.seated?.push(r.tick);
        seatedState = [r.p.weapon.primaryAmmo, r.p.weapon.primaryReserve];
      }
      if (ev.reloadDone) log.done?.push(r.tick);
      if (r.tick === 200) {
        expect(r.p.weapon.action).toBe(WeaponPhase.RELOAD);
        expect(r.p.weapon.phase).toBe(WeaponPhase.RELOAD);
        expect(r.p.weapon.reloadEmpty).toBe(true);
      }
    }
    expect(attacks).toHaveLength(33);
    expect(attacks[29]).toBe(145);
    // Dry once for the hold, then the automatic reload 0.32 s later, the long (empty) reload:
    // rounds seat at 1.44 s and it finishes at 2.72 s, when the held attack resumes at once.
    expect(log).toEqual({ dry: [146], started: [166], seated: [253], done: [330] });
    expect(seatedState).toEqual([30, 120]);
    expect(attacks.slice(30)).toEqual([330, 334, 339]);
  });

  it('reports one dry attack per hold and never reloads without a reserve', () => {
    const r = rig();
    r.p.weapon.primaryAmmo = 0;
    r.p.weapon.primaryReserve = 0;
    const hold = (tick: number): number => (tick === 30 ? 0 : Btn.ATTACK);
    expect(flagTicks(r, 60, hold, (ev) => ev.dry)).toEqual([1, 31]);
    expect(r.p.weapon.action).toBe(WeaponPhase.READY);
    expect(r.p.weapon.autoReload).toBe(0);
  });

  it('reloads with rounds left: rounds seat at 1.44 s and it is done at 2.24 s', () => {
    const r = rig();
    step(r, Btn.ATTACK);
    step(r, 0);
    expect(step(r, Btn.RELOAD).reloadStarted).toBe(true);
    expect(r.p.weapon.reloadEmpty).toBe(false);
    const seated = flagTicks(
      r,
      200,
      () => Btn.RELOAD,
      (ev) => ev.reloadSeated,
    );
    expect(seated).toEqual([3 + 87]);
    const r2 = rig();
    step(r2, Btn.ATTACK);
    step(r2, 0);
    step(r2, Btn.RELOAD);
    expect(
      flagTicks(
        r2,
        200,
        () => 0,
        (ev) => ev.reloadDone,
      ),
    ).toEqual([3 + 135]);
    expect([r2.p.weapon.primaryAmmo, r2.p.weapon.primaryReserve]).toEqual([30, 149]);
  });

  it('seats only what the reserve holds', () => {
    const r = rig();
    r.p.weapon.primaryAmmo = 10;
    r.p.weapon.primaryReserve = 5;
    step(r, Btn.RELOAD);
    for (let i = 0; i < 200; i++) step(r, 0);
    expect([r.p.weapon.primaryAmmo, r.p.weapon.primaryReserve]).toEqual([15, 0]);
  });

  it('refuses to reload with a full magazine or an empty reserve', () => {
    const r = rig();
    expect(step(r, Btn.RELOAD).reloadStarted).toBe(false);
    r.p.weapon.primaryAmmo = 10;
    r.p.weapon.primaryReserve = 0;
    step(r, 0);
    expect(step(r, Btn.RELOAD).reloadStarted).toBe(false);
    expect(r.p.weapon.action).toBe(WeaponPhase.READY);
  });
});

describe('sidearm', () => {
  function sidearmRig(t: Tuning = DEFAULT_TUNING): Rig {
    const r = rig(t);
    r.p.weapon.slot = Slot.SIDEARM;
    return r;
  }

  it('attacks once per press, at most every 549 subticks (9 ticks)', () => {
    const r = sidearmRig();
    expect(attackTicks(r, 60, (tick) => (tick % 2 === 1 ? Btn.ATTACK : 0))).toEqual([
      1, 10, 19, 28, 37, 46, 55,
    ]);
    expect(r.p.weapon.cooldown).toBeLessThanOrEqual(Math.round((60 / 420) * 60 * SUBTICKS));
  });

  it('attacks once while attack is held', () => {
    expect(attackTicks(sidearmRig(), 60, () => Btn.ATTACK)).toEqual([1]);
  });

  it('buffers a press for 0.13 s: 8 ticks counting the press', () => {
    // At 60/min the sidearm is ready again 60 ticks after attacking at tick 1, at tick 61.
    const slow = tuning((w) => {
      w.sidearm.rpm = 60;
    });
    const at = (press: number): number[] =>
      attackTicks(sidearmRig(slow), 80, (tick) => (tick === 1 || tick === press ? Btn.ATTACK : 0));
    expect(at(54)).toEqual([1, 61]);
    expect(at(53)).toEqual([1]);
    expect(at(70)).toEqual([1, 70]);
  });

  it('reloads with rounds left in 1.5 s (rounds seat at 1.13 s); the reserve stays unlimited', () => {
    const r = sidearmRig();
    r.p.weapon.sidearmAmmo = 5;
    const seated = flagTicks(
      r,
      100,
      (tick) => (tick === 1 ? Btn.RELOAD : 0),
      (ev) => ev.reloadSeated,
    );
    expect(seated).toEqual([1 + 68]);
    const r2 = sidearmRig();
    r2.p.weapon.sidearmAmmo = 5;
    const done = flagTicks(
      r2,
      100,
      (tick) => (tick === 1 ? Btn.RELOAD : 0),
      (ev) => ev.reloadDone,
    );
    expect(done).toEqual([1 + 90]);
    expect([r2.p.weapon.sidearmAmmo, r2.p.weapon.sidearmReserve]).toEqual([15, UNLIMITED]);
  });

  it('a dry press starts the 1.9 s empty reload 0.28 s later', () => {
    const r = sidearmRig();
    r.p.weapon.sidearmAmmo = 0;
    const ev = step(r, Btn.ATTACK);
    expect(ev.dry).toBe(true);
    expect(ev.attackCount).toBe(0);
    expect(r.p.weapon.autoReload).toBe(17);
    expect(
      flagTicks(
        r,
        30,
        () => 0,
        (e) => e.reloadStarted,
      ),
    ).toEqual([18]);
    expect(r.p.weapon.reloadEmpty).toBe(true);
    expect(
      flagTicks(
        r,
        150,
        () => 0,
        (e) => e.reloadDone,
      ),
    ).toEqual([18 + 114]);
    expect([r.p.weapon.sidearmAmmo, r.p.weapon.sidearmReserve]).toEqual([15, UNLIMITED]);
  });
});

describe('sprint lockout', () => {
  it('the sprint blend rises at 9/s and crosses 0.45 on the fourth tick', () => {
    const r = rig();
    r.p.sprinting = true;
    for (let i = 0; i < 3; i++) step(r, 0);
    expect(r.p.weapon.sprint).toBeLessThan(0.45);
    step(r, 0);
    expect(r.p.weapon.sprint).toBeGreaterThanOrEqual(0.45);
  });

  it('holds a held attack until the blend drops below 0.45', () => {
    const r = rig();
    r.p.sprinting = true;
    for (let i = 0; i < 60; i++) step(r, 0);
    expect(r.p.weapon.sprint).toBeGreaterThan(0.99);
    let first = -1;
    for (let i = 1; i <= 20 && first < 0; i++) {
      if (step(r, Btn.ATTACK).attackCount > 0) first = i;
      else expect(r.p.weapon.sprint).toBeGreaterThanOrEqual(0.45);
    }
    expect(first).toBe(6);
    expect(r.p.weapon.sprint).toBeLessThan(0.45);
  });

  it('a sidearm press made while sprinting fires once the blend drops, within the buffer', () => {
    const r = rig();
    r.p.weapon.slot = Slot.SIDEARM;
    r.p.sprinting = true;
    for (let i = 0; i < 60; i++) step(r, 0);
    expect(attackTicks(r, 20, () => Btn.ATTACK)).toEqual([66]);
    // A tap while still sprinting: the blend climbs back and the buffered press expires.
    const r2 = rig();
    r2.p.weapon.slot = Slot.SIDEARM;
    r2.p.sprinting = true;
    for (let i = 0; i < 60; i++) step(r2, 0);
    expect(attackTicks(r2, 20, (tick) => (tick === 61 ? Btn.ATTACK : 0))).toEqual([]);
  });

  it('no aiming down sights while the blend is at or above 0.35', () => {
    const r = rig();
    r.p.sprinting = true;
    for (let i = 0; i < 60; i++) step(r, 0);
    for (let i = 1; i <= 6; i++) {
      step(r, Btn.ADS);
      expect(r.p.weapon.sprint).toBeGreaterThanOrEqual(0.35);
      expect(r.p.weapon.adsT).toBe(0);
    }
    step(r, Btn.ADS);
    expect(r.p.weapon.sprint).toBeLessThan(0.35);
    expect(r.p.weapon.adsT).toBeGreaterThan(0);
  });
});

describe('aim down sights and spread', () => {
  it('reaches full aim in 0.18 s (11 ticks) and returns as fast', () => {
    const r = rig();
    for (let i = 0; i < 10; i++) step(r, Btn.ADS);
    expect(r.p.weapon.adsT).toBeLessThan(1);
    step(r, Btn.ADS);
    expect(r.p.weapon.adsT).toBe(1);
    expect(r.p.weapon.ads).toBe(1);
    for (let i = 0; i < 10; i++) step(r, 0);
    expect(r.p.weapon.adsT).toBeGreaterThan(0);
    step(r, 0);
    expect(r.p.weapon.adsT).toBe(0);
    expect(r.p.weapon.ads).toBe(0);
  });

  it('settles exactly at the target on the snapshot grid for hip, aim, movement, air and crouch', () => {
    const settle = (setup: (p: PlayerState) => void, buttons = 0): number => {
      const r = rig();
      setup(r.p);
      for (let i = 0; i < 120; i++) step(r, buttons);
      return r.p.weapon.spread;
    };
    const grid = (x: number): number => Math.round(x * 262144) / 262144;
    const d = DEFAULT_WEAPON_TUNING.primary;
    expect(settle(() => {})).toBe(REST_SPREAD);
    expect(REST_SPREAD).toBe(grid(d.spreadHip));
    expect(settle(() => {}, Btn.ADS)).toBe(grid(d.spreadAds));
    expect(
      settle((p) => {
        p.vel.x = 6;
      }),
    ).toBe(grid(d.spreadHip + d.spreadMoveHip));
    expect(
      settle((p) => {
        p.onGround = false;
      }),
    ).toBe(grid(d.spreadHip + d.spreadAir));
    expect(
      settle((p) => {
        p.crouching = true;
      }),
    ).toBe(grid(d.spreadHip - d.spreadCrouch));
  });

  it('blooms with each attack and decays back to rest', () => {
    const r = rig();
    for (let i = 0; i < 10; i++) step(r, Btn.ATTACK);
    expect(r.p.weapon.bloom).toBeGreaterThan(0);
    expect(r.p.weapon.spread).toBeGreaterThan(REST_SPREAD);
    for (let i = 0; i < 120; i++) step(r, 0);
    expect(r.p.weapon.bloom).toBe(0);
    expect(r.p.weapon.spread).toBe(REST_SPREAD);
  });
});

describe('switching', () => {
  it('holsters for 0.28 s (17 ticks), then draws for 0.32 s; a buffered press fires when ready', () => {
    const r = rig();
    step(r, 0);
    const S = 2;
    let ev = step(r, Btn.SLOT2);
    expect(ev.switchStarted).toBe(true);
    const w = r.p.weapon;
    expect(swapButton(w)).toBe(Btn.SLOT1);
    for (let tick = S; tick <= S + 16; tick++) {
      if (tick > S) ev = step(r, Btn.SLOT2 | Btn.ATTACK);
      expect(w.action).toBe(WeaponPhase.HOLSTER);
      expect(w.phase).toBe(WeaponPhase.HOLSTER);
      expect(w.slot).toBe(Slot.PRIMARY);
      expect(ev.drawStarted).toBe(false);
      expect(ev.attackCount).toBe(0);
    }
    ev = step(r, 0);
    expect(r.tick).toBe(S + 17);
    expect(ev.drawStarted).toBe(true);
    expect(w.slot).toBe(Slot.SIDEARM);
    expect(w.action).toBe(WeaponPhase.DRAW);
    expect(w.actionT).toBe(13);
    expect(swapButton(w)).toBe(Btn.SLOT1);
    const ticks = attackTicks(r, 30, (tick) => (tick === S + 30 ? Btn.ATTACK : 0));
    expect(ticks).toEqual([S + 36]);
    expect(w.action).toBe(WeaponPhase.READY);
  });

  it('turns ready exactly 36 ticks after the press', () => {
    const r = rig();
    step(r, Btn.SLOT2);
    for (let i = 0; i < 35; i++) step(r, 0);
    expect(r.p.weapon.action).toBe(WeaponPhase.DRAW);
    step(r, 0);
    expect(r.p.weapon.action).toBe(WeaponPhase.READY);
    expect(r.tick).toBe(1 + 36);
  });

  it('swapButton names the slot that swaps', () => {
    const w = createWeaponState(DEFAULT_WEAPON_TUNING);
    expect(swapButton(w)).toBe(Btn.SLOT2);
    w.slot = Slot.SIDEARM;
    expect(swapButton(w)).toBe(Btn.SLOT1);
    w.action = WeaponPhase.HOLSTER;
    w.switchTo = Slot.PRIMARY;
    expect(swapButton(w)).toBe(Btn.SLOT2);
  });

  it('ignores the equipped slot and retargets during the holster', () => {
    const r = rig();
    expect(step(r, Btn.SLOT1).switchStarted).toBe(false);
    step(r, Btn.SLOT2);
    step(r, 0);
    step(r, Btn.SLOT1);
    expect(r.p.weapon.switchTo).toBe(Slot.PRIMARY);
    for (let i = 0; i < 40; i++) step(r, 0);
    expect(r.p.weapon.slot).toBe(Slot.PRIMARY);
    expect(r.p.weapon.action).toBe(WeaponPhase.READY);
  });

  it('switching back mid-draw holsters only as far as the draw got', () => {
    const r = rig();
    step(r, Btn.SLOT2);
    for (let i = 0; i < 17; i++) step(r, 0);
    expect(r.p.weapon.action).toBe(WeaponPhase.DRAW);
    expect(step(r, Btn.SLOT1).switchStarted).toBe(true);
    expect(r.p.weapon.action).toBe(WeaponPhase.HOLSTER);
    step(r, 0);
    expect(r.p.weapon.slot).toBe(Slot.PRIMARY);
    expect(r.p.weapon.action).toBe(WeaponPhase.DRAW);
  });

  it('cancels a reload; rounds not yet seated stay in the reserve', () => {
    const r = rig();
    step(r, Btn.ATTACK);
    step(r, 0);
    step(r, Btn.RELOAD);
    for (let i = 0; i < 10; i++) step(r, 0);
    expect(step(r, Btn.SLOT2).switchStarted).toBe(true);
    const w = r.p.weapon;
    expect([w.action, w.reloadEmpty, w.reloadSeated]).toEqual([WeaponPhase.HOLSTER, false, false]);
    for (let i = 0; i < 40; i++) step(r, 0);
    step(r, Btn.SLOT1);
    const reloads = flagTicks(
      r,
      200,
      () => 0,
      (ev) => ev.reloadSeated || ev.reloadDone,
    );
    expect(reloads).toEqual([]);
    expect([w.slot, w.primaryAmmo, w.primaryReserve]).toEqual([Slot.PRIMARY, 29, 150]);
  });
});

describe('recoil', () => {
  it('keeps 35% of each kick in the view (events) and drives the spring with 65%', () => {
    const r = rig();
    const ev = step(r, Btn.ATTACK);
    const d = new Rng().seed(SEED, r.pid, 1);
    d.float();
    d.float();
    const f3 = d.float();
    const f4 = d.float();
    const kickYaw = (f3 - 0.5) * 0.0022;
    const kickPitch = 0.0068 * (0.85 + f4 * 0.3);
    expect(ev.kickPitch).toBeCloseTo(kickPitch * 0.35, 15);
    expect(ev.kickYaw).toBeCloseTo(kickYaw * 0.35, 15);
    const w = r.p.weapon;
    expect(Math.abs(w.springPitch - kickPitch * 0.65)).toBeLessThanOrEqual(SPRING_STEP / 2);
    expect(Math.abs(w.springYaw - kickYaw * 0.65)).toBeLessThanOrEqual(SPRING_STEP / 2);
    expect(w.springHold).toBe(6);
    // The view angles are the client's: the weapon never writes them.
    expect([r.p.pitch, r.p.yaw]).toEqual([0, 0]);
    expect([w.viewPitch, w.viewYaw]).toEqual([0, 0]);
  });

  it('pins the kick pattern of a long burst: early random yaw, then the wave; late pitch x0.38', () => {
    const r = rig();
    const t = DEFAULT_WEAPON_TUNING;
    const d = t.primary;
    let burst = 0;
    for (let i = 0; i < 90; i++) {
      const ev = step(r, Btn.ATTACK);
      if (ev.attackCount === 0) continue;
      expect(ev.attackCount).toBe(1);
      burst++;
      const draws = new Rng().seed(SEED, r.pid, r.tick);
      draws.float();
      draws.float();
      const f3 = draws.float();
      const f4 = draws.float();
      const yaw =
        burst < d.recoilWaveBurst
          ? (f3 - 0.5) * d.recoilYawEarly
          : Math.sin(burst * d.recoilWaveFreq) * d.recoilWave + (f3 - 0.5) * d.recoilYawLate;
      const pitch =
        d.recoilPitch *
        (burst <= d.recoilLateBurst ? 1 : d.recoilLateScale) *
        (d.recoilPitchMin + f4 * d.recoilPitchRange);
      expect(ev.kickYaw).toBeCloseTo(yaw * t.recoilKeep, 14);
      expect(ev.kickPitch).toBeCloseTo(pitch * t.recoilKeep, 14);
    }
    expect(burst).toBe(19);
    expect(r.p.weapon.burst).toBe(19);
  });

  it('scales kicks by 0.55 at full aim and by 0.85 crouched', () => {
    const hip = rig();
    const aimed = rig();
    const crouched = rig();
    crouched.p.crouching = true;
    for (let i = 0; i < 11; i++) {
      step(hip, 0);
      step(aimed, Btn.ADS);
      step(crouched, 0);
    }
    expect(aimed.p.weapon.ads).toBe(1);
    const k = step(hip, Btn.ATTACK).kickPitch;
    expect(step(aimed, Btn.ATTACK | Btn.ADS).kickPitch / k).toBeCloseTo(0.55, 12);
    expect(step(crouched, Btn.ATTACK).kickPitch / k).toBeCloseTo(0.85, 12);
  });

  it('holds the spring for 0.09 s, then recovers; the visual offset follows; all end at 0', () => {
    const r = rig();
    step(r, Btn.ATTACK);
    const w = r.p.weapon;
    const sp = w.springPitch;
    expect(sp).toBeGreaterThan(0);
    let view = 0;
    for (let tick = 2; tick <= 6; tick++) {
      step(r, 0);
      expect(w.springPitch).toBe(sp);
      expect(w.viewPitch).toBeGreaterThan(view);
      expect(w.viewPitch).toBeLessThanOrEqual(sp);
      view = w.viewPitch;
    }
    step(r, 0);
    expect(w.springPitch).toBeLessThan(sp);
    for (let tick = 8; tick <= 120; tick++) step(r, 0);
    expect([w.springPitch, w.springYaw, w.viewPitch, w.viewYaw, w.springHold]).toEqual([
      0, 0, 0, 0, 0,
    ]);
  });

  it('clamps the spring target', () => {
    const t = tuning((w) => {
      w.primary.rpm = 36000;
      w.primary.recoilPitch = 0.2;
      w.primary.recoilYawEarly = 2;
      w.primary.recoilYawLate = 2;
    });
    const r = rig(t);
    for (let i = 0; i < 10; i++) step(r, Btn.ATTACK);
    expect(Math.abs(r.p.weapon.springPitch - 0.3)).toBeLessThanOrEqual(SPRING_STEP / 2);
    expect(Math.abs(r.p.weapon.springYaw)).toBeLessThanOrEqual(0.2 + SPRING_STEP / 2);
  });

  it('a pause over 0.24 s ends the burst and draws a new wave phase from the rng', () => {
    const r = rig();
    step(r, Btn.ATTACK);
    for (let tick = 2; tick <= 15; tick++) {
      step(r, 0);
      expect(r.p.weapon.burst).toBe(1);
    }
    step(r, 0);
    expect(r.p.weapon.burst).toBe(0);
    expect(r.p.weapon.recoilPhase).toBe(new Rng().seed(SEED, r.pid, 16).u32() >>> 16);
  });
});

describe('attack direction', () => {
  it('pins the draw order: a random point in the cone from the first two floats', () => {
    const r = rig();
    const ev = step(r, Btn.ATTACK);
    const a = attackAt(ev, 0);
    const d = new Rng().seed(SEED, r.pid, 1);
    const angle = d.float() * Math.PI * 2;
    const radius = Math.tan(REST_SPREAD) * Math.sqrt(d.float());
    const cx = Math.cos(angle) * radius;
    const cy = Math.sin(angle) * radius;
    const inv = 1 / Math.sqrt(cx * cx + cy * cy + 1);
    expect(a.dir.x).toBeCloseTo(cx * inv, 15);
    expect(a.dir.y).toBeCloseTo(cy * inv, 15);
    expect(a.dir.z).toBeCloseTo(-inv, 15);
  });

  it('carries the weapon, the command seq and the eye position', () => {
    const r = rig();
    r.p.pos.x = 4;
    r.p.pos.y = 2;
    r.p.pos.z = -7;
    r.p.eye = 1.05;
    const a = attackAt(step(r, Btn.ATTACK), 0);
    expect(a.weapon).toBe(Slot.PRIMARY);
    expect(a.seq).toBe(1);
    expect(a.origin).toEqual({ x: 4, y: r.p.pos.y + r.p.eye, z: -7 });
    expect(Math.hypot(a.dir.x, a.dir.y, a.dir.z)).toBeCloseTo(1, 12);
    const s = rig();
    s.p.weapon.slot = Slot.SIDEARM;
    step(s, 0);
    expect(attackAt(step(s, Btn.ATTACK), 0)).toMatchObject({ weapon: Slot.SIDEARM, seq: 2 });
  });

  it('follows the spring offset when springAim is 1, and ignores it at 0', () => {
    for (const springAim of [1, 0]) {
      const r = rig(
        tuning((w) => {
          noSpread(w);
          w.springAim = springAim;
        }),
      );
      r.p.yaw = 0.3;
      r.p.pitch = -0.2;
      step(r, Btn.ATTACK);
      for (let i = 0; i < 3; i++) step(r, Btn.ATTACK);
      const ev = step(r, Btn.ATTACK);
      expect(r.tick).toBe(5);
      const w = r.p.weapon;
      expect(w.viewPitch).toBeGreaterThan(0);
      const dir = attackAt(ev, 0).dir;
      const pitch = r.p.pitch + w.viewPitch * springAim;
      const yaw = r.p.yaw + w.viewYaw * springAim;
      expect(dir.x).toBeCloseTo(-Math.cos(pitch) * Math.sin(yaw), 14);
      expect(dir.y).toBeCloseTo(Math.sin(pitch), 14);
      expect(dir.z).toBeCloseTo(-Math.cos(pitch) * Math.cos(yaw), 14);
      const ray = aimRay(r.p, createRay(), springAim);
      expect(ray.dir.x).toBeCloseTo(dir.x, 14);
      expect(ray.dir.y).toBeCloseTo(dir.y, 14);
      expect(ray.dir.z).toBeCloseTo(dir.z, 14);
    }
  });

  it('stays inside the spread cone and is a unit vector', () => {
    const r = rig();
    const ray = createRay();
    let n = 0;
    for (const input of randomInputs(10000, 5)) {
      const spread = r.p.weapon.spread;
      const ev = apply(r, input);
      if (ev.attackCount === 0) continue;
      aimRay(r.p, ray, DEFAULT_WEAPON_TUNING.springAim);
      for (let k = 0; k < ev.attackCount; k++) {
        const dir = attackAt(ev, k).dir;
        expect(Math.hypot(dir.x, dir.y, dir.z)).toBeCloseTo(1, 12);
        const dot = dir.x * ray.dir.x + dir.y * ray.dir.y + dir.z * ray.dir.z;
        expect(dot).toBeGreaterThanOrEqual(Math.cos(spread) - 1e-12);
        n++;
      }
    }
    expect(n).toBeGreaterThan(200);
  });
});

describe('aimRay', () => {
  it('starts at the eye and points along the view, with the camera pitch limit', () => {
    const p = createPlayerState(DEFAULT_TUNING);
    p.pos.x = 1;
    p.pos.y = 2;
    p.pos.z = 3;
    p.eye = 1.5;
    p.yaw = Math.PI / 2;
    const ray = createRay();
    expect(aimRay(p, ray)).toBe(ray);
    expect(ray.origin).toEqual({ x: 1, y: 3.5, z: 3 });
    expect(ray.dir.x).toBeCloseTo(-1, 15);
    expect(ray.dir.y).toBeCloseTo(0, 15);
    expect(ray.dir.z).toBeCloseTo(0, 15);
    p.yaw = 0;
    p.pitch = 1.6;
    aimRay(p, ray);
    expect(ray.dir.y).toBeCloseTo(Math.sin(1.55), 15);
    p.pitch = -2;
    aimRay(p, ray);
    expect(ray.dir.y).toBeCloseTo(Math.sin(-1.55), 15);
  });
});

describe('attacks per tick', () => {
  const counts = (t: Tuning, n: number): number[] => {
    const r = rig(t);
    const out: number[] = [];
    for (let i = 0; i < n; i++) out.push(step(r, Btn.ATTACK).attackCount);
    return out;
  };

  it('fires several attacks in one tick when the rate allows, up to the cap', () => {
    const rpm = (n: number, max?: number): Tuning =>
      tuning((w) => {
        w.primary.rpm = n;
        if (max !== undefined) w.maxAttacksPerTick = max;
      });
    expect(counts(rpm(7200), 5)).toEqual([3, 2, 2, 2, 2]);
    expect(counts(rpm(36000), 5)).toEqual([3, 3, 3, 3, 3]);
    expect(counts(rpm(36000, 1), 3)).toEqual([1, 1, 1]);
    expect(counts(rpm(36000, 10), 3)).toEqual([3, 3, 3]);
  });

  it('sums the kicks of every attack in the tick', () => {
    const r = rig(
      tuning((w) => {
        w.primary.rpm = 36000;
      }),
    );
    const ev = step(r, Btn.ATTACK);
    expect(ev.attackCount).toBe(3);
    expect(ev.kickPitch).toBeGreaterThan(3 * 0.35 * 0.0068 * 0.85 - 1e-12);
  });
});

describe('out of play', () => {
  it('only tracks the buttons, forgetting a held attack', () => {
    const r = rig();
    r.p.weapon.slot = Slot.SIDEARM;
    step(r, Btn.ATTACK);
    r.p.alive = false;
    const before = copyWeaponState(createWeaponState(DEFAULT_WEAPON_TUNING), r.p.weapon);
    r.ev.attackCount = 2;
    const ev = step(r, Btn.ATTACK | Btn.ADS);
    expect(ev.attackCount).toBe(0);
    expect(r.p.weapon.prevButtons).toBe(Btn.ADS);
    expect({ ...r.p.weapon, prevButtons: 0 }).toEqual({ ...before, prevButtons: 0 });
    // Back in play with attack still held: that counts as a press.
    r.p.alive = true;
    for (let i = 0; i < 10; i++) step(r, 0);
    r.p.alive = false;
    step(r, Btn.ATTACK);
    r.p.alive = true;
    expect(step(r, Btn.ATTACK).attackCount).toBe(1);
  });
});

describe('determinism and snapshots', () => {
  it('replays bit for bit from the same seeds and inputs; another player id rolls differently', () => {
    const inputs = randomInputs(600, 21);
    const run = (pid: number): unknown[] => {
      const r = rig(DEFAULT_TUNING, pid);
      return inputs.map((i) => record(apply(r, i)));
    };
    const a = run(3);
    expect(run(3)).toEqual(a);
    const b = run(4);
    expect(b).not.toEqual(a);
  });

  it('round-trips every state exactly through the snapshot codec', () => {
    const r = rig();
    r.p.weapon.primaryAmmo = 3;
    r.p.weapon.primaryReserve = 5;
    let reloads = 0;
    let switches = 0;
    let dry = 0;
    for (const input of randomInputs(3000, 99)) {
      const ev = apply(r, input);
      if (ev.reloadDone) reloads++;
      if (ev.drawStarted) switches++;
      if (ev.dry) dry++;
      expect(roundTrip(r.p.weapon, r.tick % 5)).toEqual(r.p.weapon);
    }
    // The run went through reloads, switches and dry attacks (and so the codec saw them).
    expect(reloads).toBeGreaterThan(2);
    expect(switches).toBeGreaterThan(2);
    expect(dry).toBeGreaterThan(0);
    expect(r.p.weapon.primaryReserve).toBe(0);
  });

  it('a client resuming from a decoded snapshot predicts exactly what the server steps', () => {
    const inputs = randomInputs(800, 7);
    const server = rig();
    for (let i = 0; i < 400; i++) apply(server, inputs[i] as Input);
    const client = rig();
    client.tick = server.tick;
    const view = new DataView(new ArrayBuffer(WEAPON_STATE_BYTES));
    writeWeaponState(view, 0, server.p.weapon);
    readWeaponState(view, 0, client.p.weapon);
    for (let i = 400; i < 800; i++) {
      const input = inputs[i] as Input;
      expect(record(apply(client, input))).toEqual(record(apply(server, input)));
      expect(client.p.weapon).toEqual(server.p.weapon);
    }
  });

  it('writes the unlimited reserve and negative cooldown and spring values', () => {
    const w = createWeaponState(DEFAULT_WEAPON_TUNING);
    w.cooldown = -4;
    w.springPitch = -0.25;
    w.springYaw = -3 / 65536;
    w.viewPitch = -0.125;
    w.viewYaw = 32767 / 65536;
    expect(roundTrip(w)).toEqual(w);
    expect(roundTrip(w).sidearmReserve).toBe(UNLIMITED);
  });
});
