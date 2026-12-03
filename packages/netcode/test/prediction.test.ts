/**
 * Predictor: local prediction against a server that runs the seat the way room.ts does (one queued
 * command per tick, otherwise the player holds still), directly or over an ordered link with
 * delay, jitter and stalls.
 */

import {
  createCommandBatch,
  decodeCommands,
  encodeCommands,
  quantizeCommand,
  Writer,
} from '@folktown/shared/net';
import {
  Btn,
  type Command,
  copyCommand,
  createCommand,
  createPlayerState,
  createStepEvents,
  DEFAULT_TUNING,
  damagePlayer,
  horizontalSpeed,
  PLAYER_STATE_BYTES,
  type PlayerState,
  Rng,
  resetPlayer,
  type StepEvents,
  stepPlayer,
  stepWeapon,
  TICK_DT,
  type Vec3,
  type World,
  writePlayerState,
} from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import { COMMAND_RING, Predictor, sameState } from '../src/index.ts';
import { Inputs, testWorld } from './helpers/play.ts';

const T = DEFAULT_TUNING;
const TICK_MS = TICK_DT * 1000;
const SEED = 0x5a17_0001;
const SLOT = 3;

function v3(): Vec3 {
  return { x: 0, y: 0, z: 0 };
}

function stateBytes(p: PlayerState): Uint8Array {
  const bytes = new Uint8Array(PLAYER_STATE_BYTES);
  writePlayerState(new DataView(bytes.buffer), 0, p);
  return bytes;
}

function expectNear(a: Vec3, b: Vec3, digits = 9): void {
  expect(a.x).toBeCloseTo(b.x, digits);
  expect(a.y).toBeCloseTo(b.y, digits);
  expect(a.z).toBeCloseTo(b.z, digits);
}

/** One seat as room.ts runs it: one queued command per tick, otherwise the player holds still. */
class Authority {
  readonly player: PlayerState = createPlayerState(T);
  readonly queue: Command[] = [];
  /** Attacks per applied seq. */
  readonly attacks = new Map<number, number>();
  readonly world: World;
  seed: number;
  ack = 0;
  lastSeq = 0;
  /** Set on join and respawn; the test clears it when a snapshot carries it. */
  teleport = true;
  starvedTicks = 0;
  /** Starved ticks after the first command was applied. */
  starvedInPlay = 0;
  respawns = 0;
  jumps = 0;
  attackTotal = 0;
  reloads = 0;
  switches = 0;
  private outTicks = 0;
  private readonly batch = createCommandBatch();
  private readonly ev: StepEvents = createStepEvents();
  private readonly rng = new Rng();
  private readonly bytes = new Uint8Array(PLAYER_STATE_BYTES);
  private readonly view = new DataView(this.bytes.buffer);

  constructor(world: World, seed = SEED) {
    this.world = world;
    this.seed = seed;
    resetPlayer(this.player, 0, 0, 0, 0, T);
  }

  /** A command message from the client; seqs already seen are ignored. */
  receive(message: Uint8Array): void {
    const n = decodeCommands(message, this.batch);
    for (let i = 0; i < n; i++) {
      const c = this.batch[i] as Command;
      if (c.seq <= this.lastSeq) continue;
      this.lastSeq = c.seq;
      this.queue.push(copyCommand(createCommand(), c));
    }
  }

  tick(): void {
    const c = this.queue.shift();
    if (c === undefined) {
      this.starvedTicks++;
      if (this.ack > 0) this.starvedInPlay++;
    } else {
      this.ack = c.seq;
      stepPlayer(this.world, this.player, c, T, this.ev);
      stepWeapon(this.player, c, T, this.rng.seed(this.seed, SLOT, c.seq), this.ev);
      this.attacks.set(c.seq, this.ev.attackCount);
      this.attackTotal += this.ev.attackCount;
      if (this.ev.jumped) this.jumps++;
      if (this.ev.reloadStarted) this.reloads++;
      if (this.ev.switchStarted) this.switches++;
    }
    // Out of play for half a second: back in at the spawn, as a respawn.
    if (this.player.alive) {
      this.outTicks = 0;
    } else {
      this.outTicks++;
      if (this.outTicks >= 30) {
        resetPlayer(this.player, 0, 0, 0, 0, T);
        this.teleport = true;
        this.respawns++;
        this.outTicks = 0;
      }
    }
  }

  /** The own state as a snapshot carries it (valid until the next call). */
  own(): DataView {
    writePlayerState(this.view, 0, this.player);
    return this.view;
  }
}

/** Walks forward at half input with a fixed view, along the z axis where nothing is in the way. */
function walk(seq: number, out: Command): Command {
  out.seq = seq;
  out.moveX = 0;
  out.moveZ = 0.5;
  out.yaw = 0;
  out.pitch = 0;
  out.buttons = 0;
  out.viewTick = 0;
  return quantizeCommand(out);
}

/** `walk`, holding the attack button. */
function walkAttacking(seq: number, out: Command): Command {
  walk(seq, out);
  out.buttons = Btn.ATTACK;
  return out;
}

/** One direction of an ordered link (like TCP): delay ± jitter, never overtaking, maybe stalled. */
class Pipe<M> {
  /** Messages sent in [stallFrom, stallUntil) arrive at `stallUntil` at the earliest. */
  stallFrom = Number.POSITIVE_INFINITY;
  stallUntil = Number.NEGATIVE_INFINITY;
  private readonly delayMs: number;
  private readonly jitterMs: number;
  private readonly rng: Rng;
  private readonly items: { at: number; msg: M }[] = [];
  private last = Number.NEGATIVE_INFINITY;

  constructor(delayMs: number, jitterMs: number, seed: number) {
    this.delayMs = delayMs;
    this.jitterMs = jitterMs;
    this.rng = new Rng(seed);
  }

  send(now: number, msg: M): void {
    const j = this.jitterMs > 0 ? this.rng.range(-this.jitterMs, this.jitterMs) : 0;
    let at = Math.max(this.last, now + Math.max(0, this.delayMs + j));
    if (now >= this.stallFrom && now < this.stallUntil) at = Math.max(at, this.stallUntil);
    this.last = at;
    this.items.push({ at, msg });
  }

  /** The messages that have arrived by `now`, oldest first. */
  take(now: number): M[] {
    const out: M[] = [];
    for (let head = this.items[0]; head !== undefined && head.at <= now; head = this.items[0]) {
      out.push(head.msg);
      this.items.shift();
    }
    return out;
  }
}

interface OwnSnapshot {
  ack: number;
  teleport: boolean;
  bytes: Uint8Array;
}

interface RunOptions {
  /** Client frames, and server ticks. */
  ticks: number;
  seed: number;
  /** One-way delay and its jitter, ms (40 ± 30). */
  delayMs?: number;
  jitterMs?: number;
  /** An uplink stall: commands sent in [from, until) ms arrive at `until` at the earliest. */
  stall?: { from: number; until: number };
  /** The match seed of the server's weapon rng; the client predicts with SEED. */
  serverSeed?: number;
  /** Runs after each server tick, to change the server's state behind the client's back. */
  afterTick?: (tick: number, a: Authority) => void;
}

interface RunResult {
  p: Predictor;
  a: Authority;
  /** Snapshots applied with the teleport flag. */
  teleports: number;
  /** Attacks predicted live per seq, for commands predicted on a state no teleport replaced. */
  predicted: Map<number, number>;
}

/**
 * Client frames at k·T and server ticks half a tick later, snapshots every second tick. Each frame
 * the client applies the newest snapshot, the teleport flag OR'd over the frame's snapshots, then
 * predicts and sends one command: what NetClient does.
 */
function run(o: RunOptions): RunResult {
  const world = testWorld();
  const a = new Authority(world, o.serverSeed ?? SEED);
  const p = new Predictor({ world, matchSeed: SEED, ownSlot: SLOT });
  const delay = o.delayMs ?? 40;
  const jitter = o.jitterMs ?? 30;
  const up = new Pipe<Uint8Array>(delay, jitter, o.seed * 2 + 1);
  const down = new Pipe<OwnSnapshot>(delay, jitter, o.seed * 2 + 2);
  if (o.stall !== undefined) {
    up.stallFrom = o.stall.from;
    up.stallUntil = o.stall.until;
  }
  const inputs = new Inputs(o.seed);
  const writer = new Writer(128);
  const cmd = createCommand();
  const predicted = new Map<number, number>();
  let teleports = 0;
  for (let k = 0; k < o.ticks; k++) {
    const now = k * TICK_MS;
    const arrived = down.take(now);
    const newest = arrived[arrived.length - 1];
    if (newest !== undefined) {
      const teleport = arrived.some((s) => s.teleport);
      if (teleport) {
        teleports++;
        // Commands predicted before a teleport were predicted on a state the server replaced.
        for (const seq of predicted.keys()) if (seq > newest.ack) predicted.delete(seq);
      }
      p.reconcile(
        newest.ack,
        new DataView(newest.bytes.buffer),
        newest.bytes.length,
        teleport,
        now,
      );
    }
    inputs.next(k + 1, cmd);
    const ev = p.predict(cmd, now);
    if (p.hasState) predicted.set(cmd.seq, ev.attackCount);
    up.send(now, encodeCommands(writer, [cmd], 1).slice());

    const t = now + TICK_MS / 2;
    for (const message of up.take(t)) a.receive(message);
    a.tick();
    o.afterTick?.(k, a);
    if (k % 2 === 0) {
      down.send(t, { ack: a.ack, teleport: a.teleport, bytes: stateBytes(a.player) });
      a.teleport = false;
    }
  }
  return { p, a, teleports, predicted };
}

/** Client and server side by side with no link: the test moves commands and states by hand. */
class Rig {
  readonly world = testWorld();
  readonly a: Authority;
  readonly p: Predictor;
  readonly cmd = createCommand();
  readonly writer = new Writer(128);
  readonly input: (seq: number, out: Command) => Command;
  seq = 0;
  now = 1000;

  constructor(input: (seq: number, out: Command) => Command, serverSeed = SEED) {
    this.input = input;
    this.a = new Authority(this.world, serverSeed);
    this.p = new Predictor({ world: this.world, matchSeed: SEED, ownSlot: SLOT });
  }

  /** The client predicts `n` commands, one per frame, and sends them; `lost` ones never arrive. */
  produce(n: number, lost: (seq: number) => boolean = () => false): StepEvents | null {
    let ev: StepEvents | null = null;
    for (let i = 0; i < n; i++) {
      this.now += TICK_MS;
      this.seq++;
      this.input(this.seq, this.cmd);
      ev = this.p.predict(this.cmd, this.now);
      if (!lost(this.seq)) this.a.receive(encodeCommands(this.writer, [this.cmd], 1));
    }
    return ev;
  }

  /** The server runs `n` ticks. */
  serve(n: number): void {
    for (let i = 0; i < n; i++) this.a.tick();
  }

  /** The client applies the server's current state as a snapshot. */
  reconcile(teleport = false): number {
    return this.p.reconcile(this.a.ack, this.a.own(), PLAYER_STATE_BYTES, teleport, this.now);
  }

  /** The server's state once it has applied every command it holds. */
  drained(): Uint8Array {
    this.serve(this.a.queue.length);
    return stateBytes(this.a.player);
  }

  /** Joined and walking: the first state applied, then 30 commands of which the server ran 24. */
  start(): this {
    this.reconcile(true);
    this.produce(30);
    this.serve(24);
    expect(this.reconcile()).toBe(0);
    return this;
  }
}

describe('prediction against an agreeing server', () => {
  it('never corrects over a minute of play with jitter, a stall and starved ticks', () => {
    const r = run({ ticks: 3600, seed: 11, stall: { from: 20_000, until: 20_400 } });
    const { p, a } = r;
    // Only teleports (the join, any respawn) reset the state: every prediction was right,
    expect(r.teleports).toBe(1 + a.respawns);
    expect(p.corrections).toBe(r.teleports);
    expect(p.snaps).toBe(r.teleports);
    expect(p.errors.count).toBeGreaterThan(1000);
    expect(p.errors.zeros).toBe(p.errors.count);
    expect(p.errors.p99).toBe(0);
    expect(p.errors.max).toBe(0);
    // though the server often held the player still for want of commands,
    expect(a.starvedInPlay).toBeGreaterThan(10);
    // and the play had jumps, attacks, reloads and weapon switches.
    expect(a.jumps).toBeGreaterThan(10);
    expect(a.attackTotal).toBeGreaterThan(50);
    expect(a.reloads).toBeGreaterThan(2);
    expect(a.switches).toBeGreaterThan(2);
    // The events played as each command was predicted are the server's.
    let compared = 0;
    for (const [seq, n] of r.predicted) {
      const served = a.attacks.get(seq);
      if (served === undefined) continue;
      expect(n, `attacks of seq ${seq}`).toBe(served);
      compared++;
    }
    expect(compared).toBeGreaterThan(3000);
  });

  it('converges after the server moves the player: one correction, then agreement', () => {
    const r = run({
      ticks: 1800,
      seed: 12,
      afterTick: (k, a) => {
        if (k === 900) a.player.pos.x += 0.5;
      },
    });
    expect(r.p.corrections).toBe(r.teleports + 1);
    expect(r.p.snaps).toBe(r.teleports);
    expect(r.p.errors.count - r.p.errors.zeros).toBe(1);
    expect(r.p.errors.max).toBeCloseTo(0.5, 6);
  });

  it('replays a full ring of pending commands', () => {
    const r = new Rig(walk);
    r.produce(COMMAND_RING - 1);
    expect(r.p.pending).toBe(COMMAND_RING - 1);
    r.reconcile(true);
    expect(r.p.replayed).toBe(COMMAND_RING - 1);
    expect(stateBytes(r.p.state)).toEqual(r.drained());
  });
});

describe('corrections', () => {
  it('measures a shove, corrects the state at once and blends what is drawn over 100 ms', () => {
    const r = new Rig(walk).start();
    r.a.player.pos.x += 0.5;
    r.serve(2);
    const before = r.p.renderPosition(0.5, r.now, v3());
    expect(r.reconcile()).toBeCloseTo(0.5, 9);
    expect(r.p.lastCorrected).toBe(true);
    expect(r.p.lastSnapped).toBe(false);
    // The simulated state is the server's with the pending commands replayed on top,
    expect(stateBytes(r.p.state)).toEqual(r.drained());
    // while what is drawn stays put and the correction blends out over 100 ms.
    expectNear(r.p.renderPosition(0.5, r.now, v3()), before);
    expectNear(r.p.correction(r.now, v3()), { x: -0.5, y: 0, z: 0 });
    expectNear(r.p.correction(r.now + 50, v3()), { x: -0.25, y: 0, z: 0 });
    expectNear(r.p.correction(r.now + 100, v3()), v3(), 12);
    // From then on the server agrees again.
    r.produce(10);
    r.serve(10);
    expect(r.reconcile()).toBe(0);
    expect(r.p.corrections).toBe(2);
    expect(r.p.errors.max).toBeCloseTo(0.5, 9);
  });

  it('keeps what is drawn continuous through overlapping corrections', () => {
    const r = new Rig(walk).start();
    for (const shove of [0.5, -0.3]) {
      r.a.player.pos.x += shove;
      r.serve(1);
      const before = r.p.renderPosition(0.5, r.now, v3());
      expect(r.reconcile()).toBeCloseTo(Math.abs(shove), 9);
      expectNear(r.p.renderPosition(0.5, r.now, v3()), before);
      if (shove > 0) r.produce(3);
    }
    // The first correction was half blended out (50 ms) when the second came.
    expectNear(r.p.correction(r.now, v3()), { x: -0.5 * 0.5 + 0.3, y: 0, z: 0 });
    expect(stateBytes(r.p.state)).toEqual(r.drained());
  });

  it('agrees with a repeat of a corrected state, as when the server held the player still', () => {
    const r = new Rig(walk).start();
    r.a.player.pos.x += 0.5;
    expect(r.reconcile()).toBeCloseTo(0.5, 9);
    expect(r.reconcile()).toBe(0);
    expect(r.p.lastCorrected).toBe(false);
    expect(r.p.corrections).toBe(2);
    expect(r.p.errors.count - r.p.errors.zeros).toBe(1);
  });

  it('corrects state the server changed without moving the player, with error 0', () => {
    const r = new Rig(walk).start();
    expect(damagePlayer(r.a.player, 25)).toBe(true);
    expect(r.reconcile()).toBe(0);
    expect(r.p.lastCorrected).toBe(true);
    expect(r.p.corrections).toBe(2);
    expect(r.p.state.health).toBe(r.a.player.health);
    expect(stateBytes(r.p.state)).toEqual(r.drained());
  });

  it('takes a state an ulp off as agreement (another JavaScript engine), 1e-5 m off as a correction', () => {
    const r = new Rig(walk).start();
    const own = r.a.own();
    // Position and velocity one ulp off, as JavaScriptCore's Math.sin or exp can leave them.
    for (const o of [0, 8, 16, 24, 40]) own.setBigUint64(o, own.getBigUint64(o, true) ^ 1n, true);
    expect(r.p.reconcile(r.a.ack, own, PLAYER_STATE_BYTES, false, r.now)).toBe(0);
    expect(r.p.lastCorrected).toBe(false);
    expect(r.p.corrections).toBe(1);
    expect(r.p.errors.max).toBe(0);
    own.setFloat64(0, own.getFloat64(0, true) + 1e-5, true);
    expect(r.p.reconcile(r.a.ack, own, PLAYER_STATE_BYTES, false, r.now)).toBeCloseTo(1e-5, 12);
    expect(r.p.lastCorrected).toBe(true);
    expect(r.p.lastSnapped).toBe(false);
    expect(r.p.corrections).toBe(2);
  });

  it('compares the 13 f64 fields within 1e-6 and every other byte exactly', () => {
    const p = createPlayerState(T);
    resetPlayer(p, 1.5, 0.25, -3, 0, T);
    Object.assign(p.vel, { x: 2, y: -1, z: 0.5 });
    Object.assign(p.lastSafe, { x: 4, y: 5, z: 6 });
    p.eye = 1.25;
    p.health = 77;
    p.fallSpeed = 3.5;
    p.stride = 0.75;
    const a = new DataView(stateBytes(p).buffer);
    // The layout this relies on (state.ts): the f64 fields first, in this order.
    const f64 = [1.5, 0.25, -3, 2, -1, 0.5, 1.25, 77, 3.5, 0.75, 4, 5, 6];
    for (let i = 0; i < f64.length; i++) expect(a.getFloat64(i * 8, true)).toBe(f64[i]);
    for (let o = 0; o < PLAYER_STATE_BYTES; o++) {
      const b = new DataView(stateBytes(p).buffer);
      expect(sameState(a, b, PLAYER_STATE_BYTES)).toBe(true);
      if (o < f64.length * 8) {
        if (o % 8 !== 0) continue;
        b.setBigUint64(o, b.getBigUint64(o, true) ^ 1n, true);
        expect(sameState(a, b, PLAYER_STATE_BYTES), `f64 at ${o}, 1 ulp`).toBe(true);
        b.setFloat64(o, a.getFloat64(o, true) + 1e-5, true);
        expect(sameState(a, b, PLAYER_STATE_BYTES), `f64 at ${o}, 1e-5`).toBe(false);
      } else {
        b.setUint8(o, b.getUint8(o) ^ 1);
        expect(sameState(a, b, PLAYER_STATE_BYTES), `byte ${o}`).toBe(false);
      }
    }
  });

  it('measures a lost command as about one tick of motion, then agrees again', () => {
    const r = new Rig(walk).start();
    r.serve(6);
    r.produce(10, (seq) => seq === 35);
    r.serve(9);
    const step = horizontalSpeed(r.a.player.vel) * TICK_DT;
    const error = r.reconcile();
    expect(error).toBeGreaterThan(0.5 * step);
    expect(error).toBeLessThan(1.5 * step);
    expect(stateBytes(r.p.state)).toEqual(stateBytes(r.a.player));
    r.produce(10);
    r.serve(10);
    expect(r.reconcile()).toBe(0);
  });

  it('blends a 1.9 m correction and snaps one over 2 m, counting its error', () => {
    const r = new Rig(walk).start();
    r.a.player.pos.z += 1.9;
    expect(r.reconcile()).toBeCloseTo(1.9, 9);
    expect(r.p.lastSnapped).toBe(false);
    r.a.player.pos.z += 5;
    expect(r.reconcile()).toBeCloseTo(5, 9);
    expect(r.p.lastSnapped).toBe(true);
    expect(r.p.snaps).toBe(2);
    expect(r.p.correction(r.now, v3())).toEqual(v3());
    expectNear(r.p.renderPosition(0, r.now, v3()), r.p.state.pos, 12);
    expect(r.p.errors.max).toBeCloseTo(5, 9);
    expect(stateBytes(r.p.state)).toEqual(r.drained());
  });

  it('snaps on the teleport flag without counting an error', () => {
    const r = new Rig(walk).start();
    const counted = r.p.errors.count;
    resetPlayer(r.a.player, 10, 0, 10, 0, T);
    expect(r.reconcile(true)).toBeNaN();
    expect(r.p.lastError).toBeNaN();
    expect(r.p.lastSnapped).toBe(true);
    expect(r.p.errors.count).toBe(counted);
    expect(stateBytes(r.p.state)).toEqual(r.drained());
    // A teleport snaps even when the client was already right.
    r.produce(4);
    r.serve(4);
    expect(r.reconcile(true)).toBeNaN();
    expect(r.p.lastSnapped).toBe(true);
    expect(r.p.snaps).toBe(3);
  });

  it('needs the server match seed: another seed corrects the weapon state, never the position', () => {
    const r = run({ ticks: 900, seed: 13, serverSeed: SEED + 1 });
    expect(r.a.attackTotal).toBeGreaterThan(10);
    expect(r.p.corrections).toBeGreaterThan(r.teleports + 5);
    expect(r.p.errors.max).toBe(0);
  });
});

describe('before the first state', () => {
  it('records commands with empty events, then replays them on the first state', () => {
    const r = new Rig(walkAttacking);
    const start = { ...r.p.state.pos };
    const ev = r.produce(6);
    expect(ev?.attackCount).toBe(0);
    expect(r.p.hasState).toBe(false);
    expect(r.p.pending).toBe(6);
    expect(r.p.state.pos).toEqual(start);
    r.serve(2);
    expect(r.reconcile(true)).toBeNaN();
    expect(r.p.hasState).toBe(true);
    expect(r.p.replayed).toBe(4);
    expect(r.p.pending).toBe(4);
    expect(stateBytes(r.p.state)).toEqual(r.drained());
    expect(r.a.attackTotal).toBeGreaterThan(0);
  });

  it('takes repeats of the state before any command as agreement', () => {
    const r = new Rig(walk);
    expect(r.reconcile(true)).toBeNaN();
    expect(r.p.corrections).toBe(1);
    r.produce(3);
    // The commands are still on their way: the same state again, ack 0.
    expect(r.reconcile()).toBeNaN();
    expect(r.p.lastCorrected).toBe(false);
    expect(r.p.corrections).toBe(1);
    expect(r.p.errors.count).toBe(0);
    r.serve(3);
    expect(r.reconcile()).toBe(0);
  });
});

describe('drawing and links', () => {
  it('draws between the last two predicted ticks', () => {
    const r = new Rig(walk).start();
    const q = { ...r.p.prevPos };
    const s = { ...r.p.state.pos };
    expect(Math.hypot(s.x - q.x, s.y - q.y, s.z - q.z)).toBeGreaterThan(0.01);
    expectNear(r.p.renderPosition(0, r.now, v3()), q, 12);
    expectNear(r.p.renderPosition(1, r.now, v3()), s, 12);
    const mid = { x: (q.x + s.x) / 2, y: (q.y + s.y) / 2, z: (q.z + s.z) / 2 };
    expectNear(r.p.renderPosition(0.5, r.now, v3()), mid, 12);
  });

  it('starts a new link on the kept state; reset forgets the state', () => {
    const r = new Rig(walk).start();
    const pos = { ...r.p.state.pos };
    r.p.clearCommands();
    expect(r.p.latestSeq).toBe(0);
    expect(r.p.ackSeq).toBe(0);
    expect(r.p.pending).toBe(0);
    expect(r.p.hasState).toBe(true);
    // The new link's seq 1 is predicted on the kept state.
    r.p.predict(walk(1, createCommand()), r.now);
    expect(r.p.latestSeq).toBe(1);
    expect(r.p.pending).toBe(1);
    expect(r.p.prevPos).toEqual(pos);
    r.p.reset();
    expect(r.p.hasState).toBe(false);
    expect(r.p.lastError).toBeNaN();
    const held = { ...r.p.state.pos };
    const ev = r.p.predict(walkAttacking(1, createCommand()), r.now);
    expect(r.p.state.pos).toEqual(held);
    expect(ev.attackCount).toBe(0);
  });
});
