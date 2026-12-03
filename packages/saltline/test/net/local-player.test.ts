/**
 * The local player on the shared core, in Node with a fake game: `?core=shared` movement matches
 * the sim and is interpolated to the frame; presses survive frames without a tick; teleports and
 * resets carry over; online, the predicted state reaches the player object, server damage is the
 * only damage, kicks reach the view once, and commands carry the input.
 */

import { NO_SLOT } from '@folktown/shared/net';
import {
  Btn,
  createCommand,
  createPlayerState,
  DEFAULT_TUNING,
  Slot,
  spawnYaw,
  TICK_DT,
} from '@folktown/sim/saltline';
import { describe, expect, it, vi } from 'vitest';
import {
  createLocalPlayer,
  createSampler,
  installSharedCore,
  liveWorld,
  // @ts-expect-error: plain JS module without types.
} from '../../src/net/local-player.js';

class V3 {
  x = 0;
  y = 0;
  z = 0;
  set(x: number, y: number, z: number) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  copy(v: { x: number; y: number; z: number }) {
    return this.set(v.x, v.y, v.z);
  }
}

function fakeInput() {
  const held = new Set<string>();
  const pressed = new Set<string>();
  return {
    move: { x: 0, y: 0 },
    fire: false,
    ads: false,
    sprint: false,
    crouch: false,
    held,
    pressedSet: pressed,
    down: (n: string) => held.has(n),
    pressed: (n: string) => pressed.has(n),
    endFrame() {
      pressed.clear();
    },
  };
}

function fakePlayer() {
  const A = {
    pos: new V3(),
    vel: new V3(),
    yaw: 0,
    pitch: 0,
    health: 100,
    maxHealth: 100,
    alive: true,
    onGround: true,
    sprinting: false,
    crouching: false,
    ads: 0,
    speed: 0,
    enabled: true,
    invulnerable: false,
    resets: 0,
    reset(J: { pos: { x: number; y: number; z: number }; yaw?: number }) {
      A.pos.copy(J.pos);
      A.yaw = J.yaw || 0;
      A.vel.set(0, 0, 0);
      A.health = A.maxHealth;
      A.alive = true;
      A.resets++;
    },
    damage: vi.fn(),
    addRecoil: vi.fn(),
  };
  return A;
}

/** Flat ground at y = 0, no walls. */
function flatWorld() {
  return {
    bounds: null,
    seaY: -50,
    quayX: 1e9,
    surface: '',
    moveCapsule(
      pos: V3,
      vel: V3,
      dt: number,
      _r: number,
      _h: number,
      _s: boolean,
      out: { onGround: boolean; hitWall: boolean; hitCeil: boolean; surface: string },
    ) {
      pos.x += vel.x * dt;
      pos.y += vel.y * dt;
      pos.z += vel.z * dt;
      out.onGround = false;
      out.hitWall = false;
      out.hitCeil = false;
      out.surface = 'grass';
      if (pos.y <= 0) {
        pos.y = 0;
        if (vel.y < 0) vel.y = 0;
        out.onGround = true;
      }
      return out;
    },
    headroom: () => true,
  };
}

function fakeGame() {
  const input = fakeInput();
  const A = fakePlayer();
  const events: { name: string; payload: unknown }[] = [];
  const G: Record<string, unknown> = {
    input,
    player: A,
    events: { emit: (name: string, payload: unknown) => events.push({ name, payload }) },
  };
  return { G, A, input, events };
}

/** Runs `frames` frames of `dt` through `move`, clearing presses after each like the game. */
function run(
  move: (dt: number) => unknown,
  input: ReturnType<typeof fakeInput>,
  frames: number,
  dt = 1 / 60,
) {
  let last: unknown;
  for (let i = 0; i < frames; i++) {
    last = move(dt);
    input.endFrame();
  }
  return last;
}

describe('?core=shared', () => {
  it('walks forward along -z at yaw 0, at the sim walk speed', () => {
    const { G, A, input } = fakeGame();
    const core = installSharedCore(G, { world: flatWorld(), now: () => 0 });
    expect(G.netMove).toBe(core.move);
    input.move.y = 1;
    run(core.move, input, 60);
    expect(A.pos.z).toBeLessThan(-3);
    expect(Math.abs(A.pos.x)).toBeLessThan(1e-6);
    expect(A.speed).toBeCloseTo(DEFAULT_TUNING.move.walkSpeed, 1);
    core.dispose();
    expect(G.netMove).toBeUndefined();
  });

  it('keeps a jump tap made in a frame without a tick', () => {
    const { G, A, input } = fakeGame();
    const core = installSharedCore(G, { world: flatWorld(), now: () => 0 });
    run(core.move, input, 10);
    input.pressedSet.add('jump');
    core.move(TICK_DT * 0.3); // no tick this frame
    input.endFrame();
    const fx = core.move(TICK_DT);
    expect(fx.jumped).toBe(true);
    expect(core.state.vel.y).toBeGreaterThan(0);
    run(core.move, input, 5);
    expect(A.pos.y).toBeGreaterThan(0);
  });

  it('draws between the last two ticks', () => {
    const { G, A, input } = fakeGame();
    const core = installSharedCore(G, { world: flatWorld(), now: () => 0 });
    input.move.y = 1;
    run(core.move, input, 30);
    const before = core.state.pos.z;
    core.move(TICK_DT * 1.5); // one tick and half a tick left over
    const after = core.state.pos.z;
    expect(A.pos.z).toBeLessThan(before);
    expect(A.pos.z).toBeGreaterThan(after);
  });

  it('carries on from a teleport and from a reset', () => {
    const { G, A, input } = fakeGame();
    const core = installSharedCore(G, { world: flatWorld(), now: () => 0 });
    run(core.move, input, 5);
    A.pos.set(100, 0, -40);
    run(core.move, input, 3);
    expect(A.pos.x).toBeCloseTo(100, 6);
    expect(A.pos.z).toBeCloseTo(-40, 6);
    A.reset({ pos: { x: 5, y: 0, z: 7 }, yaw: 1 });
    expect(core.state.pos).toEqual({ x: 5, y: 0, z: 7 });
    expect(core.state.yaw).toBe(1);
    run(core.move, input, 3);
    expect(A.pos.x).toBeCloseTo(5, 6);
    core.dispose();
    A.reset({ pos: { x: 0, y: 0, z: 0 } });
    expect(core.state.pos.x).toBe(5); // no longer wrapped
  });

  it('reports a hard landing with its fall damage, which single-player applies', () => {
    const { G, A, input } = fakeGame();
    const core = installSharedCore(G, { world: flatWorld(), now: () => 0 });
    run(core.move, input, 2);
    A.pos.set(0, 40, 0);
    let landed = 0;
    let damage = 0;
    for (let i = 0; i < 240 && !landed; i++) {
      const fx = core.move(1 / 60);
      landed = fx.landed;
      damage = fx.damage;
      expect(fx.health).toBe(false);
    }
    expect(landed).toBeGreaterThan(13);
    expect(damage).toBeGreaterThan(0);
    expect(A.health).toBe(100); // audio.js passes fx.damage to A.damage in single-player
  });
});

describe('sampler', () => {
  it('fills movement, view angles and buttons, and only while enabled', () => {
    const { G, A, input } = fakeGame();
    const s = createSampler(G, A);
    const cmd = createCommand();
    input.move.x = -0.5;
    input.move.y = 1;
    input.sprint = true;
    input.fire = true;
    input.held.add('jump');
    A.yaw = 0.7;
    A.pitch = -0.2;
    s.fill(cmd);
    expect(cmd).toMatchObject({ moveX: -0.5, moveZ: 1, yaw: 0.7, pitch: -0.2 });
    expect(cmd.buttons).toBe(Btn.SPRINT | Btn.ATTACK | Btn.JUMP);
    A.enabled = false;
    s.fill(cmd);
    expect(cmd).toMatchObject({ moveX: 0, moveZ: 0, buttons: 0 });
  });

  it('presses the slot button the swap key means, held until release', () => {
    const { G, A, input } = fakeGame();
    const s = createSampler(G, A);
    const cmd = createCommand();
    const ws = createPlayerState(DEFAULT_TUNING).weapon;
    expect(ws.slot).toBe(Slot.PRIMARY);
    input.held.add('swap');
    input.pressedSet.add('swap');
    s.latch(ws, 0);
    expect(s.fill(cmd).buttons).toBe(Btn.SLOT2);
    input.endFrame();
    ws.slot = Slot.SIDEARM; // switched, but the key still means the same press
    s.latch(ws, 16);
    expect(s.fill(cmd).buttons).toBe(Btn.SLOT2);
    input.held.delete('swap');
    s.latch(ws, 32);
    expect(s.fill(cmd).buttons).toBe(0);
  });

  it('drops a press no command took for too long', () => {
    const { G, A, input } = fakeGame();
    const s = createSampler(G, A);
    input.pressedSet.add('reload');
    s.latch(null, 0);
    input.endFrame();
    s.latch(null, 1000);
    expect(s.fill(createCommand()).buttons).toBe(0);
  });
});

describe('liveWorld', () => {
  it('wraps the single-player physics and finds headroom like audio.js F()', () => {
    const boxes = [{ min: { x: -1, y: 1.5, z: -1 }, max: { x: 1, y: 3, z: 1 }, bulletOnly: false }];
    const physics = {
      bounds: { min: { x: -9, y: 0, z: -9 }, max: { x: 9, y: 9, z: 9 } },
      boxes,
      moveCapsule: vi.fn(() => ({
        onGround: true,
        hitWall: false,
        hitCeil: true,
        surface: 'metal',
      })),
    };
    const w = liveWorld({ physics }, { level: { seaY: -2, quayX: 50 } });
    expect(w.bounds).toBe(physics.bounds);
    expect([w.seaY, w.quayX]).toEqual([-2, 50]);
    const out = { onGround: false, hitWall: true, hitCeil: false, surface: '' };
    w.moveCapsule({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1 / 60, 0.32, 1.8, true, out);
    expect(out).toEqual({ onGround: true, hitWall: false, hitCeil: true, surface: 'metal' });
    expect(w.surface).toBe('metal');
    expect(w.headroom({ x: 0, y: 0, z: 0 }, 0.32, 1.1, 1.8)).toBe(false);
    expect(w.headroom({ x: 3, y: 0, z: 0 }, 0.32, 1.1, 1.8)).toBe(true);
    boxes[0].bulletOnly = true;
    expect(w.headroom({ x: 0, y: 0, z: 0 }, 0.32, 1.1, 1.8)).toBe(true);
  });
});

function fakeClient() {
  const state = createPlayerState(DEFAULT_TUNING);
  const client = {
    ready: false,
    state,
    tuning: DEFAULT_TUNING,
    match: null as { arena: string } | null,
    input: (_cmd: unknown) => {},
    updates: 0,
    update() {
      client.updates++;
    },
    renderPosition(out: { x: number; y: number; z: number }) {
      out.x = state.pos.x;
      out.y = state.pos.y;
      out.z = state.pos.z;
      return out;
    },
  };
  return client;
}

describe('online local player', () => {
  it('writes the predicted state into the player once the client is ready', () => {
    const { G, A } = fakeGame();
    const client = fakeClient();
    const lp = createLocalPlayer(G, { client, world: { surface: 'wood' }, now: () => 0 });
    client.state.pos = { x: 3, y: 1, z: -2 };
    lp.move(1 / 60);
    expect(client.updates).toBe(1);
    expect(A.pos.x).toBe(0);
    client.ready = true;
    client.state.health = 64;
    client.state.crouching = true;
    client.state.weapon.ads = 0.5;
    const fx = lp.move(1 / 60);
    expect([A.pos.x, A.pos.y, A.pos.z]).toEqual([3, 1, -2]);
    expect(A.health).toBe(64);
    expect(A.crouching).toBe(true);
    expect(A.ads).toBe(0.5);
    expect(fx.health).toBe(true);
    expect(fx.surface).toBe('wood');
    expect(lp.consumeFrame()).toBe(true);
    expect(lp.consumeFrame()).toBe(false);
  });

  it('waits for the first spawn without reporting an elimination', () => {
    const { G, A } = fakeGame();
    const client = fakeClient();
    client.ready = true;
    client.state.alive = false; // A new seat: the server spawns it on its next step.
    const lp = createLocalPlayer(G, { client, now: () => 0 });
    expect(lp.move(1 / 60).eliminated).toBe(false);
    expect(A.alive).toBe(true);
    expect(A.resets).toBe(0);
    client.state.alive = true;
    client.state.pos = { x: 12, y: 0, z: -4 };
    const fx = lp.move(1 / 60);
    expect(fx.eliminated).toBe(false);
    expect(A.resets).toBe(1);
    expect(A.alive).toBe(true);
    expect([A.pos.x, A.pos.z]).toEqual([12, -4]);
  });

  it('follows elimination and respawn, facing the arena centre', () => {
    const { G, A } = fakeGame();
    const client = fakeClient();
    client.ready = true;
    client.match = { arena: 'bell' };
    const level = {
      arenas: [
        { id: 'mall', x: 0, z: 0 },
        { id: 'bell', x: 30, z: 9 },
      ],
    };
    const lp = createLocalPlayer(G, { client, world: { surface: '', level }, now: () => 0 });
    client.state.pos = { x: 30, y: 0, z: 19 };
    lp.move(1 / 60);
    expect(A.resets).toBe(1); // The first spawn, south of the arena: facing -z.
    expect(A.yaw).toBeCloseTo(0, 9);
    client.state.alive = false;
    expect(lp.move(1 / 60).eliminated).toBe(true);
    expect(A.alive).toBe(false);
    expect(A.health).toBe(0);
    expect(lp.move(1 / 60).eliminated).toBe(false);
    A.yaw = 2;
    client.state.alive = true;
    client.state.health = 100;
    client.state.pos = { x: 40, y: 0, z: 9 };
    lp.move(1 / 60);
    expect(A.resets).toBe(2);
    expect(A.alive).toBe(true);
    expect(A.yaw).toBeCloseTo(spawnYaw(40, 9, level.arenas[1]), 9);
    expect(A.yaw).toBeCloseTo(Math.PI / 2, 9); // east of it: facing -x
    expect(A.pos.x).toBe(40);

    // An arena the bake doesn't know keeps the view's yaw.
    client.match = { arena: 'elsewhere' };
    client.state.alive = false;
    lp.move(1 / 60);
    A.yaw = -1;
    client.state.alive = true;
    lp.move(1 / 60);
    expect(A.resets).toBe(3);
    expect(A.yaw).toBe(-1);
  });

  it('waits for the first spawn again after a new seat, and faces the arena from it', () => {
    const { G, A } = fakeGame();
    const client = fakeClient();
    client.ready = true;
    client.match = { arena: 'bell' };
    const level = { arenas: [{ id: 'bell', x: 30, z: 9 }] };
    const lp = createLocalPlayer(G, { client, world: { surface: '', level }, now: () => 0 });
    client.state.pos = { x: 30, y: 0, z: 19 };
    lp.move(1 / 60);
    expect(A.resets).toBe(1);

    // Another room (a re-queue): its seat is not in play yet, which is no elimination, and a hit
    // taken in the old room is not shown in the new one.
    A.yaw = 2;
    lp.onDamage({ damage: 12, actor: NO_SLOT, dir: 0 });
    lp.newSeat();
    client.state.alive = false;
    const waiting = lp.move(1 / 60);
    expect(waiting.eliminated).toBe(false);
    expect(A.alive).toBe(true);
    expect(A.resets).toBe(1);
    client.state.alive = true;
    client.state.pos = { x: 40, y: 0, z: 9 };
    const fx = lp.move(1 / 60);
    expect(fx.eliminated).toBe(false);
    expect(fx.damage).toBe(0);
    expect(A.resets).toBe(2);
    expect(A.yaw).toBeCloseTo(spawnYaw(40, 9, level.arenas[0]), 9);
    expect(A.pos.x).toBe(40);

    // A new seat already in play gets a fresh view at once.
    lp.newSeat();
    client.state.pos = { x: 30, y: 0, z: 19 };
    lp.move(1 / 60);
    expect(A.resets).toBe(3);
    expect(A.yaw).toBeCloseTo(0, 9);
    expect(A.pos.z).toBe(19);
  });

  it('takes damage only from the server and kicks the view once per predicted tick', () => {
    const { G, A, events } = fakeGame();
    const recoil = A.addRecoil;
    const damage = A.damage;
    const client = fakeClient();
    client.ready = true;
    const lp = createLocalPlayer(G, { client, now: () => 0 });
    A.damage(50, null);
    A.addRecoil(1, 1);
    expect(damage).not.toHaveBeenCalled();
    expect(recoil).not.toHaveBeenCalled();

    const ev = { kickPitch: 0.035, kickYaw: -0.007, landed: true, landSpeed: 9, damaged: 40 };
    lp.onPredicted(ev, client.state, createCommand());
    expect(recoil).toHaveBeenCalledTimes(1);
    expect(recoil.mock.calls[0][0]).toBeCloseTo(0.1, 9);
    expect(recoil.mock.calls[0][1]).toBeCloseTo(-0.02, 9);
    expect(events.at(-1)?.name).toBe('net:predicted');

    lp.onDamage({ damage: 12, actor: NO_SLOT, dir: 0 });
    lp.onDamage({ damage: 20, actor: 3, dir: 0 });
    const fx = lp.move(1 / 60);
    expect(fx.landed).toBe(9);
    expect(fx.damage).toBe(32); // the predicted fall damage (40) is not shown
    expect(fx.from).toMatchObject({ x: 0, z: -10 });
    expect(lp.move(1 / 60).damage).toBe(0);

    lp.onDamage({ damage: 5, actor: NO_SLOT, dir: 0 });
    lp.dropPending();
    expect(lp.move(1 / 60).damage).toBe(0);

    lp.dispose();
    lp.dispose();
    expect(A.damage).toBe(damage);
    expect(A.addRecoil).toBe(recoil);
  });

  it('keeps the room share of each kick, with the view spring on the room tuning', () => {
    const { G, A } = fakeGame();
    const view = {
      recoilKeep: 0.35,
      recoilHold: 0.09,
      recoilRecover: 6.5,
      recoilApply: 34,
      walk: 5,
    };
    const before = { ...view };
    Object.assign(A, { viewTuning: view });
    const recoil = A.addRecoil;
    const client = fakeClient();
    client.ready = true;
    const room = (keep: number, hold: number) => ({
      ...DEFAULT_TUNING,
      weapons: { ...DEFAULT_TUNING.weapons, recoilKeep: keep, springHold: hold },
    });
    client.tuning = room(0.5, 0.2);
    const lp = createLocalPlayer(G, { client, now: () => 0 });
    expect(view).toEqual({ ...before, recoilKeep: 0.5, recoilHold: 0.2 });
    lp.onPredicted({ kickPitch: 0.05, kickYaw: 0.01 }, client.state, createCommand());
    expect(recoil.mock.calls[0][0]).toBeCloseTo(0.1, 9);
    expect(recoil.mock.calls[0][1]).toBeCloseTo(0.02, 9);

    // A resume's welcome brings a new tuning object: the next kick follows it.
    client.tuning = room(0.25, 0.1);
    lp.onPredicted({ kickPitch: 0.05, kickYaw: 0 }, client.state, createCommand());
    expect(recoil.mock.calls[1][0]).toBeCloseTo(0.2, 9);
    expect(view).toEqual({ ...before, recoilKeep: 0.25, recoilHold: 0.1 });

    lp.dispose();
    expect(view).toEqual(before);
  });

  it('turns input into the commands the client sends', () => {
    const { G, A, input } = fakeGame();
    const client = fakeClient();
    const lp = createLocalPlayer(G, { client, now: () => 0 });
    input.move.y = 1;
    input.ads = true;
    input.pressedSet.add('fire');
    A.yaw = -1.25;
    lp.move(1 / 60); // latches the tap
    const cmd = createCommand();
    client.input(cmd);
    expect(cmd).toMatchObject({ moveZ: 1, yaw: -1.25 });
    expect(cmd.buttons).toBe(Btn.ADS | Btn.ATTACK);
    client.input(cmd);
    expect(cmd.buttons).toBe(Btn.ADS);
  });
});
