/**
 * NetClient end to end: a fake server (helpers/fake-server.ts, which runs the seat the way the real
 * server does) over the in-memory transport and the lag simulator, all on one manual clock, with
 * frames of about 1000/60 ms.
 */

import {
  CloseCode,
  type CloseInfo,
  closeInfo,
  ElimCause,
  EventType,
  type MatchInfo,
  MsgType,
  type NetEvent,
  PROTOCOL_VERSION,
  type RosterEntry,
} from '@folktown/shared/net';
import { type Command, Rng } from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import {
  createTransportPair,
  type HelloOptions,
  type LagOptions,
  type LagTransport,
  lagsim,
  MAX_QUEUED_EVENTS,
  ManualClock,
  NetClient,
  rttLag,
  type ServerClockOptions,
} from '../src/index.ts';
import {
  FakeServer,
  type FakeServerOptions,
  type Pose,
  TICK_MS,
  walkerPose,
} from './helpers/fake-server.ts';
import { Inputs, testWorld } from './helpers/play.ts';

/** `play`: seeded play with attacks; `walk`: straight ahead at half input; `still`: no input. */
type Mode = 'play' | 'walk' | 'still';

interface RigOptions {
  lag?: LagOptions;
  server?: Omit<FakeServerOptions, 'scheduler' | 'world'>;
  clock?: ServerClockOptions;
  mode?: Mode;
  seed?: number;
}

interface CloseRecord {
  code: number;
  reason: string;
  info: CloseInfo;
}

interface CorrectionRecord {
  error: number;
  ack: number;
  snapped: boolean;
  at: number;
  /** The newest seq predicted when the correction came in. */
  latest: number;
}

const HELLO: HelloOptions = {
  name: 'Tester',
  join: { kind: 'quick' },
  build: 'test+1.0',
  world: '0123abcd',
};

/** A client and the fake server on one clock; each link goes through its own lag simulator. */
class Rig {
  readonly clock = new ManualClock(1000);
  readonly server: FakeServer;
  readonly client: NetClient;
  link: LagTransport;
  mode: Mode;
  readonly welcomes: boolean[] = [];
  readonly closes: CloseRecord[] = [];
  readonly events: NetEvent[] = [];
  readonly hits: NetEvent[] = [];
  readonly damage: NetEvent[] = [];
  readonly eliminations: NetEvent[] = [];
  readonly corrections: CorrectionRecord[] = [];
  readonly matches: MatchInfo[] = [];
  readonly rosters: (readonly RosterEntry[])[] = [];
  /** Attacks predicted per seq, one map per link; -1 for seqs predicted before the first state. */
  readonly attacks: Map<number, number>[] = [];
  /** The server's clock tick when each command was sampled, by seq, one map per link. */
  readonly sampled: Map<number, number>[] = [];
  private readonly lag: LagOptions;
  private readonly inputs: Inputs;
  private readonly frames: Rng;

  constructor(o: RigOptions = {}) {
    const seed = o.seed ?? 7;
    this.server = new FakeServer({ ...o.server, scheduler: this.clock, world: testWorld() });
    this.server.start();
    this.lag = o.lag ?? {};
    this.mode = o.mode ?? 'play';
    this.inputs = new Inputs(seed);
    this.frames = new Rng(seed + 1000);
    this.link = this.newLink();
    this.client = new NetClient({
      transport: this.link,
      hello: HELLO,
      world: testWorld(),
      input: (cmd) => this.sample(cmd),
      now: () => this.clock.now(),
      clock: o.clock,
      events: {
        welcome: (_msg, resumed) => {
          this.welcomes.push(resumed);
          this.attacks.push(new Map());
          this.sampled.push(new Map());
        },
        match: (match) => this.matches.push(match),
        roster: (roster) => this.rosters.push(roster),
        event: (ev) => this.events.push({ ...ev }),
        hit: (ev) => this.hits.push({ ...ev }),
        damage: (ev) => this.damage.push({ ...ev }),
        elimination: (ev) => this.eliminations.push({ ...ev }),
        predicted: (ev, _state, cmd) => {
          this.attacks[this.attacks.length - 1]?.set(
            cmd.seq,
            this.client.ready ? ev.attackCount : -1,
          );
          this.sampled[this.sampled.length - 1]?.set(cmd.seq, this.server.clockTick);
        },
        reconciled: (error, ack, snapped) =>
          this.corrections.push({
            error,
            ack,
            snapped,
            at: this.clock.now(),
            latest: this.client.predictor.latestSeq,
          }),
        close: (code, reason, info) => this.closes.push({ code, reason, info }),
      },
    });
  }

  /** A new link to the server, with its own jitter streams. */
  newLink(): LagTransport {
    const [near, far] = createTransportPair(this.clock);
    this.server.connect(far);
    const seed = (this.lag.seed ?? 1) + 100 * this.server.seqs.length;
    return lagsim(near, { ...this.lag, seed }, this.clock);
  }

  /** One frame of about 1000/60 ms (±2 ms), then the client's update. */
  frame(): void {
    this.clock.advance(1000 / 60 + this.frames.range(-2, 2));
    this.client.update(this.clock.now());
  }

  /** Frames for `ms`; `each` runs after every frame. */
  run(ms: number, each?: () => void): void {
    const end = this.clock.now() + ms;
    while (this.clock.now() < end) {
      this.frame();
      each?.();
    }
  }

  private sample(cmd: Command): void {
    if (this.mode === 'play') {
      this.inputs.fill(cmd);
      return;
    }
    cmd.moveX = 0;
    cmd.moveZ = this.mode === 'walk' ? 0.5 : 0;
    cmd.buttons = 0;
    if (this.mode === 'walk') {
      cmd.yaw = 0;
      cmd.pitch = 0;
    }
  }
}

function consecutive(seqs: readonly number[]): boolean {
  return seqs.every((s, i) => s === i + 1);
}

function angleDiff(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function mean(values: readonly number[]): number {
  let sum = 0;
  for (const v of values) sum += v;
  return values.length > 0 ? sum / values.length : Number.NaN;
}

function respawns(rig: Rig): number {
  return rig.events.filter((e) => e.type === EventType.RESPAWN).length;
}

/**
 * Every attack the client predicted on `link`, for seqs after `after`, is the server's count for
 * that seq.
 */
function compareAttacks(rig: Rig, link: number, after = 0): number {
  const predicted = rig.attacks[link];
  let total = 0;
  for (const r of rig.server.applied) {
    if (r.link !== link || r.seq <= after) continue;
    const n = predicted?.get(r.seq);
    if (n === undefined || n < 0) continue;
    expect(n, `attacks of seq ${r.seq}`).toBe(r.attacks);
    total += r.attacks;
  }
  return total;
}

/** Lengths of the runs of consecutive ticks in `ticks` (ascending), as length → count. */
function runLengths(ticks: readonly number[]): Map<number, number> {
  const out = new Map<number, number>();
  let len = 0;
  for (let i = 0; i < ticks.length; i++) {
    const t = ticks[i] as number;
    len = i > 0 && t === (ticks[i - 1] as number) + 1 ? len + 1 : 1;
    if (ticks[i + 1] !== t + 1) out.set(len, (out.get(len) ?? 0) + 1);
  }
  return out;
}

interface Steady {
  /** Mean depth the server reported, commands. */
  queue: number;
  /** Mean queue target, commands. */
  target: number;
  starvedTicksPerMin: number;
  starvedSnapshotsPerMin: number;
  /** Runs of consecutive starved ticks: length → count. */
  runs: Map<number, number>;
  /** Mean (applied tick − viewTick)·T, ms. */
  rewindMs: number;
  /** Mean (applied tick − server time at sampling)·T: uplink plus queue, ms. */
  uplinkMs: number;
  /** Mean (server time at sampling − viewTick)·T: downlink plus interpolation, ms. */
  renderLagMs: number;
  interpMs: number;
  rttMs: number;
  dropped: number;
  corrections: number;
  errorMax: number;
  emptySteps: number;
}

/** `seconds` of seeded play after a 2 s warmup. */
function steady(
  lag: LagOptions,
  clock: ServerClockOptions | undefined,
  seed: number,
  seconds: number,
): Steady {
  const rig = new Rig({ lag: { ...lag, seed }, clock, seed });
  const { client, server } = rig;
  rig.run(2000);
  const tick0 = server.tick;
  const c0 = rig.corrections.length;
  const e0 = server.emptySteps;
  const targets: number[] = [];
  const interp: number[] = [];
  rig.run(seconds * 1000, () => {
    targets.push(client.stats.queueTarget);
    interp.push(client.stats.interpDelayMs);
  });
  const minutes = seconds / 60;
  const snaps = server.snapshots.filter((s) => s.tick > tick0);
  const starved = server.starvedTicks.filter((t) => t > tick0);
  const applied = server.applied.filter((a) => a.tick > tick0);
  const sampled = rig.sampled[0] as Map<number, number>;
  const after = rig.corrections.slice(c0).filter((c) => !c.snapped || c.error > 0);
  return {
    queue: mean(snaps.map((s) => s.queue)),
    target: mean(targets),
    starvedTicksPerMin: starved.length / minutes,
    starvedSnapshotsPerMin: snaps.filter((s) => s.starved).length / minutes,
    runs: runLengths(starved),
    rewindMs: mean(applied.map((a) => (a.tick - a.viewTick) * TICK_MS)),
    uplinkMs: mean(applied.map((a) => (a.tick - (sampled.get(a.seq) ?? Number.NaN)) * TICK_MS)),
    renderLagMs: mean(
      applied.map((a) => ((sampled.get(a.seq) ?? Number.NaN) - a.viewTick) * TICK_MS),
    ),
    interpMs: mean(interp),
    rttMs: client.stats.rttMs,
    dropped: server.dropped.commands,
    corrections: after.length,
    errorMax: Math.max(0, ...after.map((c) => c.error)),
    emptySteps: server.emptySteps - e0,
  };
}

interface StallResult {
  longestRun: number;
  starvedTicks: number;
  emptySteps: number;
  corrections: number;
  errorMax: number;
  snapped: number;
  dropped: number;
  /** The queue target 2 s after the stall ended. */
  target: number;
}

/** One stall of `stallMs` (both directions) after 3 s of seeded play, then 5 s more. */
function stallRun(lag: LagOptions, stallMs: number, holdTicks: number, seed: number): StallResult {
  const rig = new Rig({ lag: { ...lag, seed }, seed, server: { holdTicks } });
  const { client, server } = rig;
  rig.run(3000);
  const tick0 = server.tick;
  const c0 = rig.corrections.length;
  const e0 = server.emptySteps;
  rig.link.stall(stallMs);
  rig.run(stallMs + 2000);
  const target = client.stats.queueTarget;
  rig.run(3000);
  const starved = server.starvedTicks.filter((t) => t > tick0);
  const after = rig.corrections.slice(c0);
  return {
    longestRun: Math.max(0, ...runLengths(starved).keys()),
    starvedTicks: starved.length,
    emptySteps: server.emptySteps - e0,
    corrections: after.length,
    errorMax: Math.max(0, ...after.map((c) => (Number.isNaN(c.error) ? 0 : c.error))),
    snapped: after.filter((c) => c.snapped).length,
    dropped: server.dropped.commands,
    target,
  };
}

interface ServerStallResult {
  /** Ticks the server dropped after the stall. */
  skipped: number;
  /** The hit made as the stall began was reported (for a stall of the server, it comes after). */
  stallHit: boolean;
  /** Of three hits made 0.1, 0.4 and 0.8 s after the stall, those reported. */
  hits: number;
  /** After the stall: how long the server time estimate was over 2 ticks off, ms, and its worst. */
  clockOffMs: number;
  clockErrMax: number;
  /** After the stall: how long the others were drawn past the newest snapshot, ms, and its most. */
  aheadMs: number;
  aheadMaxMs: number;
  /** Frames after the stall that snapped the walker's pose. */
  snaps: number;
  /** Jumps of the server's tick the clock saw. */
  jumps: number;
}

/**
 * A stall of `stallMs` after 9 s still: of the server's thread (`server`), whose tick then falls
 * behind the time by the ticks it dropped, or of the link both ways (`network`). Measured over the
 * 5 s after it. `mutePongs`: the server answers no pings from the stall on.
 */
function serverStallRun(
  lag: LagOptions,
  kind: 'server' | 'network',
  stallMs: number,
  seed: number,
  mutePongs = false,
): ServerStallResult {
  const rig = new Rig({ lag: { ...lag, seed }, seed, mode: 'still' });
  const { client, server } = rig;
  const interp = client.interpolation;
  rig.run(9000);
  const end = rig.clock.now() + stallMs;
  server.mutePongs = mutePongs;
  if (kind === 'server') server.stall(stallMs);
  else rig.link.stall(stallMs);
  server.hitOther(5, 7);
  rig.run(stallMs);
  const hits = rig.hits.length;
  const sends = [100, 400, 800];
  let clockOffUntil = end;
  let clockErrMax = 0;
  let aheadUntil = end;
  let aheadMax = 0;
  let snaps = 0;
  rig.run(5000, () => {
    const now = rig.clock.now();
    if (now >= end + (sends[0] ?? Number.POSITIVE_INFINITY)) {
      sends.shift();
      server.hitOther(5, 10);
    }
    const err = Math.abs(client.stats.serverTick - server.clockTick);
    clockErrMax = Math.max(clockErrMax, err);
    if (err > 2) clockOffUntil = now;
    const ahead = (interp.renderTick - interp.newestTick) * TICK_MS;
    aheadMax = Math.max(aheadMax, ahead);
    if (ahead > 0) aheadUntil = now;
    if (client.remotes[5]?.snapped) snaps++;
  });
  return {
    skipped: server.skippedTicks,
    stallHit: rig.hits.some((h) => h.damage === 7),
    hits: rig.hits.slice(hits).filter((h) => h.damage === 10).length,
    clockOffMs: round(clockOffUntil - end, 0),
    clockErrMax: round(clockErrMax, 1),
    aheadMs: round(aheadUntil - end, 0),
    aheadMaxMs: round(aheadMax, 0),
    snaps,
    jumps: client.clock.jumps,
  };
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

describe('NetClient against a fake server', () => {
  it('joins, plays 20 s at 80 ± 20 ms RTT with no correction and reports its statistics', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 11) });
    const { client, server } = rig;
    expect(client.phase).toBe('connecting');
    rig.run(20_000);

    expect(server.hellos).toHaveLength(1);
    expect(server.hellos[0]).toMatchObject({
      t: 'hello',
      protocol: PROTOCOL_VERSION,
      build: 'test+1.0',
      world: '0123abcd',
      name: 'Tester',
      join: { kind: 'quick' },
      resume: null,
    });
    expect(rig.welcomes).toEqual([false]);
    expect(client.phase).toBe('joined');
    expect(client.ready).toBe(true);
    expect(client.id).toBe(3);
    expect(client.room).toBe('K7QX2M');
    expect(client.resumeToken).toBe(server.token);
    expect(client.roster.map((r) => r.id)).toEqual([3, 5]);

    // One command per tick, every one accepted, in order.
    const seqs = server.seqs[0] ?? [];
    expect(seqs.length).toBeGreaterThan(1150);
    expect(consecutive(seqs)).toBe(true);
    expect(server.dropped).toEqual({ frames: 0, commands: 0, pings: 0, controls: 0 });
    expect(server.overflowed).toBe(0);

    // Only the join's teleport (and any respawn) reset the state: every prediction was right,
    const resets = 1 + respawns(rig);
    expect(client.predictor.corrections).toBe(resets);
    expect(client.predictor.snaps).toBe(resets);
    expect(client.errors.count).toBeGreaterThan(500);
    expect(client.errors.max).toBe(0);
    // and every attack played as it was predicted is one the server applied.
    expect(compareAttacks(rig, 0)).toBeGreaterThan(20);

    const s = client.stats;
    expect(s.rttMs).toBeGreaterThan(65);
    expect(s.rttMs).toBeLessThan(100);
    expect(s.snapshotRate).toBeGreaterThan(28);
    expect(s.snapshotRate).toBeLessThan(32);
    expect(s.interpDelayMs).toBeGreaterThan(66);
    expect(s.interpDelayMs).toBeLessThan(200);
    expect(Math.abs(s.serverTick - server.tick)).toBeLessThan(2);
    // Nothing starved, so the queue target stays at its base of two commands.
    expect(s.queueTarget).toBeCloseTo(2, 6);
    expect(s.predictionErrorP99M).toBe(0);
    expect(s.remotePlayers).toBe(1);
    expect(s.bytesInPerSec).toBeGreaterThan(0);
    expect(s.bytesOutPerSec).toBeGreaterThan(0);
    expect(s.dilation).toBeGreaterThanOrEqual(0.97);
    expect(s.dilation).toBeLessThanOrEqual(1.03);
  });

  it('draws 15 other players on their paths and reports the rewind of its last attack', () => {
    const walkers = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    const rig = new Rig({ lag: rttLag(80, 20, 12), server: { walkers } });
    const { client, server } = rig;
    rig.run(2000);
    const pose: Pose = { x: 0, y: 0, z: 0, yaw: 0 };
    let hidden = 0;
    let ownShown = 0;
    let worst = 0;
    let worstYaw = 0;
    const behind: number[] = [];
    rig.run(8000, () => {
      const r = client.interpolation.renderTick;
      for (const v of client.remotes) {
        if (v.slot === 3) {
          if (v.visible) ownShown++;
          continue;
        }
        if (!v.visible) {
          hidden++;
          continue;
        }
        walkerPose(v.slot, r, pose);
        worst = Math.max(worst, Math.hypot(v.x - pose.x, v.y - pose.y, v.z - pose.z));
        worstYaw = Math.max(worstYaw, angleDiff(v.yaw, pose.yaw));
      }
      behind.push((server.tick - r) * TICK_MS - client.stats.interpDelayMs);
    });
    expect(hidden).toBe(0);
    expect(ownShown).toBe(0);
    expect(client.stats.remotePlayers).toBe(15);
    expect(worst).toBeLessThan(0.05);
    expect(worstYaw).toBeLessThan(0.05);
    // R trails the server by the one-way delay (40 ms) plus the interpolation delay.
    expect(mean(behind)).toBeGreaterThan(20);
    expect(mean(behind)).toBeLessThan(60);

    // Stop attacking, so the last attack's snapshot comes back, then compare the client's
    // estimate with the rewind the server would apply.
    rig.mode = 'still';
    rig.run(500);
    const attacks = server.applied.filter((c) => c.attacks > 0);
    const last = attacks[attacks.length - 1];
    expect(last).toBeDefined();
    const rewind = Math.min(350, ((last?.tick ?? 0) - (last?.viewTick ?? 0)) * TICK_MS);
    expect(client.stats.lastRewindMs).toBeCloseTo(rewind, 6);
  });

  it('blends a 0.5 m correction out over 100 ms and agrees again after it', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 13), mode: 'walk' });
    const { client, server } = rig;
    rig.run(3000);
    const before = rig.corrections.length;
    const zeros = client.errors.zeros;
    const out = { x: 0, y: 0, z: 0 };
    const x0 = client.renderPosition(out).x;
    let lastX = x0;
    let maxStep = 0;
    server.shove(0.5, 0, 0);
    rig.run(3000, () => {
      const x = client.renderPosition(out).x;
      maxStep = Math.max(maxStep, Math.abs(x - lastX));
      lastX = x;
    });
    const fresh = rig.corrections.slice(before);
    expect(fresh).toHaveLength(1);
    expect(fresh[0]?.error).toBeCloseTo(0.5, 6);
    expect(fresh[0]?.snapped).toBe(false);
    expect(client.errors.zeros - zeros).toBeGreaterThan(80);
    // What is drawn moved over by 0.5 m, a little each frame, and has no correction left.
    expect(lastX - x0).toBeCloseTo(0.5, 6);
    expect(maxStep).toBeLessThan(0.12);
    expect(maxStep).toBeGreaterThan(0.05);
    expect(Math.hypot(client.correction.x, client.correction.y, client.correction.z)).toBe(0);
  });

  it('snaps on a teleport and on a correction over 2 m', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 14), mode: 'still' });
    const { client, server } = rig;
    rig.run(2000);
    server.teleportTo(10, 0, 10);
    rig.run(500);
    let last = rig.corrections[rig.corrections.length - 1];
    expect(last?.snapped).toBe(true);
    expect(last?.error).toBeNaN();
    const out = client.renderPosition({ x: 0, y: 0, z: 0 });
    expect([out.x, out.y, out.z]).toEqual([10, 0, 10]);
    const n = rig.corrections.length;
    server.shove(3, 0, 0);
    rig.run(500);
    expect(rig.corrections).toHaveLength(n + 1);
    last = rig.corrections[n];
    expect(last?.snapped).toBe(true);
    expect(last?.error).toBeCloseTo(3, 6);
    expect(client.renderPosition(out).x).toBeCloseTo(13, 6);
    expect(client.errors.max).toBeCloseTo(3, 6);
  });

  it('reports hits, damage, an elimination and the respawn', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 15), mode: 'still' });
    const { client, server } = rig;
    rig.run(2000);
    server.hitOther(5, 30);
    rig.run(300);
    expect(rig.hits).toEqual([
      expect.objectContaining({ type: EventType.HIT, actor: 3, target: 5, damage: 30 }),
    ]);
    expect(rig.damage).toEqual([]);

    const from = walkerPose(5, server.tick, { x: 0, y: 0, z: 0, yaw: 0 });
    const at = server.player.pos;
    const dir = Math.atan2(-(from.x - at.x), -(from.z - at.z));
    const n = rig.corrections.length;
    server.hitOwn(5, 40);
    rig.run(300);
    expect(rig.damage).toEqual([
      expect.objectContaining({ actor: 5, target: 3, damage: 40, lethal: false }),
    ]);
    expect(angleDiff(rig.damage[0]?.dir ?? Number.NaN, dir)).toBeLessThanOrEqual(
      Math.PI / 128 + 1e-9,
    );
    // The health changed and the position did not: one correction of 0 m.
    expect(rig.corrections.slice(n)).toEqual([
      expect.objectContaining({ error: 0, snapped: false }),
    ]);
    expect(client.state.health).toBe(server.player.health);
    expect(client.state.health).toBeLessThan(client.state.maxHealth);

    server.hitOwn(5, 100);
    rig.run(200);
    expect(rig.events.slice(-2).map((e) => e.type)).toEqual([EventType.HIT, EventType.ELIMINATION]);
    expect(rig.damage[1]).toMatchObject({ actor: 5, target: 3, lethal: true });
    expect(rig.eliminations).toEqual([
      expect.objectContaining({ target: 3, actor: 5, cause: ElimCause.ATTACK }),
    ]);
    expect(client.state.alive).toBe(false);

    rig.run(800);
    expect(rig.events.filter((e) => e.type === EventType.RESPAWN)).toEqual([
      expect.objectContaining({ target: 3 }),
    ]);
    expect(client.state.alive).toBe(true);
    expect(client.state.health).toBe(client.state.maxHealth);
    expect(rig.corrections[rig.corrections.length - 1]?.snapped).toBe(true);
  });

  it('follows match and roster messages', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 16), mode: 'still' });
    const { client, server } = rig;
    rig.run(1000);
    server.sendMatch({ phase: 'scoreboard', winner: 3 });
    rig.run(200);
    expect(rig.matches).toEqual([expect.objectContaining({ phase: 'scoreboard', winner: 3 })]);
    expect(client.match).toMatchObject({ phase: 'scoreboard', winner: 3 });
    server.sendMatch({ phase: 'live', winner: null, seed: 0x1234_5678 });
    rig.run(200);
    expect(client.predictor.matchSeed).toBe(0x1234_5678);
    server.sendRoster();
    rig.run(200);
    expect(rig.rosters.map((r) => r.map((e) => e.id))).toEqual([[3, 5]]);
  });

  it('sends nothing while away and refills the server queue on return', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 17), mode: 'walk' });
    const { client, server } = rig;
    rig.run(3000);
    const awayAt = rig.clock.now();
    client.away();
    rig.run(1000);
    expect(server.controls).toEqual(['away']);
    expect(server.away).toBe(true);
    const seqs = server.currentSeqs.length;
    const frames = server.frameSizes[0]?.length ?? 0;
    rig.run(1000);
    expect(server.currentSeqs.length).toBe(seqs);
    expect(server.frameSizes[0]?.length).toBe(frames);
    // Away doesn't stop the player's steps: past the 12-tick hold the server steps idle commands,
    // so nobody hangs in the air.
    expect(server.emptySteps).toBeGreaterThan(90);
    const backAt = rig.clock.now();
    expect(server.snapshots.filter((s) => s.at > awayAt + 200 && s.starved)).toEqual([]);
    const corrections = rig.corrections.length;
    client.back();
    const prefill = client.clock.prefill;
    rig.run(3000);
    expect(server.controls).toEqual(['away', 'back']);
    // The queue restarts with the target depth in one frame,
    expect(server.frameSizes[0]?.[frames]).toBe(prefill);
    expect(prefill).toBeGreaterThanOrEqual(3);
    // and the commands the server dropped on 'away' cost at most a small blended correction.
    const after = rig.corrections.slice(corrections);
    expect(after.length).toBeLessThanOrEqual(2);
    for (const c of after) {
      expect(c.snapped).toBe(false);
      expect(c.error).toBeLessThan(0.6);
      expect(c.at).toBeLessThan(backAt + 1000);
    }
  });

  it('delivers no event over 1 s old when a hidden tab returns, and every message', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 25), mode: 'still' });
    const { client, server } = rig;
    rig.run(2000);
    const events = rig.events.length;
    // Hidden for 10 s: no updates, while the snapshots and messages keep coming.
    client.away();
    const hiddenAt = rig.clock.now();
    server.hitOther(5, 30);
    rig.clock.advanceTo(hiddenAt + 3000);
    server.hitOwn(5, 10);
    server.sendMatch({ phase: 'scoreboard', winner: 3 });
    server.sendRoster();
    rig.clock.advanceTo(hiddenAt + 9500);
    server.hitOther(5, 20);
    rig.clock.advanceTo(hiddenAt + 10_000);
    client.back();
    rig.frame();
    // Only the hit from half a second ago is still news; the state the others reported came with
    // the snapshots, and the messages are all delivered.
    const fresh = [
      expect.objectContaining({ type: EventType.HIT, actor: 3, target: 5, damage: 20 }),
    ];
    expect(rig.events.slice(events)).toEqual(fresh);
    expect(rig.hits).toEqual(fresh);
    expect(rig.damage).toEqual([]);
    expect(client.state.health).toBe(server.player.health);
    expect(rig.matches).toEqual([expect.objectContaining({ phase: 'scoreboard', winner: 3 })]);
    expect(rig.rosters).toHaveLength(1);
    rig.run(1000);
    expect(rig.events.slice(events)).toEqual(fresh);

    // A 600 ms main-thread hitch holds up the events that come in meanwhile: they are delivered.
    server.hitOwn(5, 10);
    rig.link.stall(600);
    rig.clock.advanceTo(rig.clock.now() + 600);
    rig.run(200);
    expect(rig.damage).toEqual([expect.objectContaining({ actor: 5, target: 3, damage: 10 })]);
  });

  it('keeps the newest events, in order, when over 256 wait for an update', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 26), mode: 'still' });
    const { client, server } = rig;
    rig.run(2000);
    const got: number[] = [];
    client.events = { ...client.events, event: (ev, tick) => got.push(tick * 64 + ev.damage) };
    // Hidden for 0.6 s while every snapshot carries 64 events: 960 of them, none stale.
    const sent: number[] = [];
    server.onTick = (tick) => {
      if (tick % 2 !== 0) return;
      for (let i = 0; i < 64; i++) {
        server.push({ type: EventType.HIT, target: 5, actor: 3, damage: i });
        sent.push(tick * 64 + i);
      }
    };
    client.away();
    const hiddenAt = rig.clock.now();
    rig.clock.advanceTo(hiddenAt + 250);
    server.sendMatch({ phase: 'scoreboard', winner: 3 });
    rig.clock.advanceTo(hiddenAt + 500);
    server.onTick = null;
    rig.clock.advanceTo(hiddenAt + 600);
    client.back();
    rig.frame();
    expect(sent.length).toBeGreaterThan(900);
    expect(got.length).toBeGreaterThanOrEqual(MAX_QUEUED_EVENTS / 2);
    expect(got.length).toBeLessThanOrEqual(MAX_QUEUED_EVENTS);
    expect(got).toEqual(sent.slice(-got.length));
    // The match message among the events dropped is delivered.
    expect(rig.matches).toEqual([expect.objectContaining({ phase: 'scoreboard', winner: 3 })]);
  });

  it('leaves: the server frees the seat and the client reports close 1000', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 18) });
    const { client, server } = rig;
    rig.run(2000);
    client.leave();
    expect(client.phase).toBe('closed');
    rig.run(1000);
    expect(server.controls).toEqual(['leave']);
    expect(server.used).toBe(false);
    expect(server.linked).toBe(false);
    expect(rig.closes).toEqual([{ code: 1000, reason: 'left', info: closeInfo(1000) }]);
    const seqs = server.currentSeqs.length;
    const pongs = server.pongs;
    rig.run(1000);
    expect(server.currentSeqs.length).toBe(seqs);
    expect(server.pongs).toBe(pongs);
    expect(rig.closes).toHaveLength(1);
  });

  it('resumes on a new link after the server restarts', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 19) });
    const { client, server } = rig;
    rig.run(3000);
    const token = client.resumeToken;
    server.close(CloseCode.SERVER_RESTART, 'restart');
    rig.run(300);
    expect(client.phase).toBe('closed');
    expect(rig.closes).toEqual([{ code: 1012, reason: 'restart', info: closeInfo(1012) }]);
    expect(rig.closes[0]?.info.action).toBe('reconnect');

    client.resume(rig.newLink());
    const resumedAt = rig.clock.now();
    const emptyBefore = server.emptySteps;
    rig.run(5000);
    expect(server.hellos).toHaveLength(2);
    expect(server.hellos[1]).toMatchObject({
      resume: token,
      join: { kind: 'room', code: 'K7QX2M' },
    });
    expect(rig.welcomes).toEqual([false, true]);
    expect(client.phase).toBe('joined');
    expect(client.resumeToken).toBe(server.token);
    expect(client.resumeToken).not.toBe(token);
    // Seqs restart at 1 on the new link; the state snapped to the server's once more.
    const seqs = server.seqs[1] ?? [];
    expect(seqs.length).toBeGreaterThan(250);
    expect(consecutive(seqs)).toBe(true);
    const resets = 2 + respawns(rig);
    expect(client.predictor.snaps).toBe(resets);
    // A resume doesn't refill the server's hold budget, so the player stepped idle commands until
    // the new link's first command arrived. The client re-based on each changed state at once,
    // blended, and agreed from then on; only the commands it predicted before that may differ.
    expect(server.emptySteps).toBeGreaterThan(emptyBefore);
    const late = rig.corrections.filter((c) => c.at > resumedAt && !c.snapped);
    expect(client.predictor.corrections).toBe(resets + late.length);
    expect(late.length).toBeLessThanOrEqual(3);
    for (const c of late) {
      // Nothing is predicted for ack 0, the state before the first command: no error to measure.
      if (c.ack > 0) expect(c.error).toBeLessThan(0.5);
      else expect(c.error).toBeNaN();
      expect(c.at).toBeLessThan(resumedAt + 500);
    }
    expect(client.errors.max).toBeLessThan(0.5);
    const stale = Math.max(0, ...late.map((c) => c.latest));
    expect(stale).toBeLessThan(15);
    expect(compareAttacks(rig, 1, stale)).toBeGreaterThan(0);
  });

  it('closes with 1002 on a malformed frame from the server', () => {
    for (const raw of [new Uint8Array([MsgType.SNAP, 0, 1]), '{"t":"bogus"}']) {
      const rig = new Rig({ lag: rttLag(40, 0, 20) });
      rig.run(1000);
      rig.server.sendRaw(raw);
      rig.run(200);
      expect(rig.client.phase).toBe('closed');
      expect(rig.closes).toHaveLength(1);
      expect(rig.closes[0]?.code).toBe(1002);
      expect(rig.closes[0]?.reason).toMatch(/^protocol error: /);
      // On the wire the close is 1000: browsers may send no other code below 3000.
      expect(rig.server.clientCloses).toEqual([1000]);
      expect(rig.server.linked).toBe(false);
    }
  });

  it('rides out a 500 ms stall: nothing dropped, a few blended corrections, the queue drains', () => {
    const rig = new Rig({ lag: rttLag(80, 20, 21) });
    const { client, server } = rig;
    rig.run(3000);
    const before = rig.corrections.length;
    const stallAt = rig.clock.now();
    rig.link.stall(500);
    const depth: number[] = [];
    rig.run(4000, () => depth.push(client.stats.inputQueueDepth));
    // The client skipped the ticks it could no longer send in time, and the burst after the
    // stall fitted COMMAND_BURST and the server's queue.
    expect(client.stats.skippedTicks).toBeGreaterThan(0);
    expect(server.dropped).toEqual({ frames: 0, commands: 0, pings: 0, controls: 0 });
    expect(server.overflowed).toBe(0);
    // The server held the player still for its 12-tick budget, then stepped empty commands,
    expect(server.emptySteps).toBeGreaterThan(0);
    // which the client corrected for soon after the stall, blended, never snapped.
    const after = rig.corrections.slice(before);
    expect(after.length).toBeGreaterThan(0);
    expect(after.length).toBeLessThanOrEqual(4);
    for (const c of after) {
      expect(c.snapped).toBe(false);
      expect(c.error).toBeLessThan(1);
      expect(c.at).toBeLessThan(stallAt + 2000);
    }
    // The server's queue filled up behind the stall and drained back to the target,
    expect(Math.max(...depth)).toBeGreaterThan(10);
    expect(Math.max(...depth.slice(-60))).toBeLessThanOrEqual(client.stats.queueTarget + 2);
    expect(client.stats.queueTarget).toBeLessThan(3);
    // and the predictions agree again.
    const zeros = client.errors.zeros;
    const n = rig.corrections.length;
    rig.run(1000);
    expect(rig.corrections).toHaveLength(n);
    expect(client.errors.zeros - zeros).toBeGreaterThan(20);
    expect(Math.hypot(client.correction.x, client.correction.y, client.correction.z)).toBe(0);
  });

  it('keeps events and the others in step when the server drops ticks after a stall', {
    timeout: 60_000,
  }, () => {
    // After a stall of 1.5 s the server's tick stays 86 ticks behind the time. Before the clock
    // started over on such a jump, it ran that far ahead for up to 8 s, which cut fresh events as
    // stale, and the others were drawn past the newest snapshot for 2 to 3 s.
    for (const [rtt, jitter] of [
      [80, 20],
      [150, 40],
    ] as const) {
      for (const seed of [1, 2]) {
        const r = serverStallRun(rttLag(rtt, jitter), 'server', 1500, seed);
        expect(r).toMatchObject({ skipped: 86, jumps: 1, stallHit: true, hits: 3 });
        expect(r.clockOffMs).toBeLessThan(400);
        expect(r.aheadMs).toBeLessThan(150);
      }
    }
    // Until a pong shows the jump, the newest snapshot bounds the cut: with none coming, the clock
    // stays ahead, and still no event is lost.
    const mute = serverStallRun(rttLag(80, 20), 'server', 1500, 1, true);
    expect(mute).toMatchObject({ skipped: 86, jumps: 0, stallHit: true, hits: 3 });
    expect(mute.clockOffMs).toBeGreaterThan(4900);
    // A 300 ms stall drops 14 ticks, which a pong shows at 80 ms.
    const short = serverStallRun(rttLag(80, 20), 'server', 300, 1);
    expect(short).toMatchObject({ skipped: 14, jumps: 1, stallHit: true, hits: 3 });
    expect(short.aheadMs).toBeLessThan(600);
    // A network stall drops none and is no jump; the hit it held up for 1.5 s is stale.
    expect(serverStallRun(rttLag(80, 20), 'network', 1500, 1)).toMatchObject({
      skipped: 0,
      jumps: 0,
      stallHit: false,
      hits: 3,
      clockOffMs: 0,
      aheadMs: 0,
    });
  });

  it('keeps a main-thread hitch out of its RTT, jitter, interpolation and queue target', () => {
    // The frames coming in are held for 600 ms, a pong among them: once by the network, updates
    // running on, and twice by a main-thread hitch, during which nothing runs and after which the
    // frames that came in meanwhile are handled in one burst, before or after the first update.
    const run = (kind: 'stall' | 'hitch' | 'hitch, update first', clock?: ServerClockOptions) => {
      const rig = new Rig({ lag: rttLag(80, 20, 23), clock });
      const { client, server } = rig;
      const s = client.stats;
      const lag = () =>
        (client.interpolation.newestTick - client.interpolation.renderTick) * TICK_MS;
      rig.run(4500);
      let normalLag = 0;
      rig.run(500, () => {
        normalLag = Math.max(normalLag, lag());
      });
      const pongs = server.pongs;
      while (server.pongs === pongs) rig.frame(); // the pong is on its way back
      const before = { rtt: s.rttMs, jitter: s.jitterMs, delay: s.interpDelayMs };
      const end = rig.clock.now() + 600;
      rig.link.stall(600);
      if (kind === 'stall') rig.run(600);
      else if (kind === 'hitch') rig.clock.advanceTo(end);
      else {
        rig.clock.advanceTo(end - 1);
        client.update(rig.clock.now());
      }
      rig.run(200);
      const soon = { rtt: s.rttMs, jitter: s.jitterMs, delay: s.interpDelayMs };
      let maxLag = 0;
      rig.run(3000, () => {
        maxLag = Math.max(maxLag, lag());
      });
      return { before, soon, normalLag, maxLag, rtt: s.rttMs, target: s.queueTarget };
    };
    const old = run('stall', { stallMs: Number.POSITIVE_INFINITY }); // before the stall rule
    const stall = run('stall'); // after it (the default)
    // Before the stall rule (stallMs: Infinity, the old behaviour), the network's stall is
    // measured: the pong it held raises the RTT, the burst the jitter and with it the
    // interpolation delay, and the others are drawn further behind for a while.
    expect(old.soon.rtt).toBeGreaterThan(old.before.rtt + 60);
    expect(old.soon.jitter).toBeGreaterThan(20);
    expect(old.soon.delay).toBeGreaterThan(old.before.delay + 30);
    expect(old.maxLag).toBeGreaterThan(old.normalLag + 40);
    for (const kind of ['hitch', 'hitch, update first'] as const) {
      const r = run(kind);
      expect(r.before, kind).toEqual(stall.before);
      // A hitch's is not: the frames it held were handled late, which says nothing of the network,
      expect(r.soon.rtt, kind).toBe(r.before.rtt);
      expect(r.soon.jitter, kind).toBeLessThan(r.before.jitter + 1);
      expect(r.soon.delay, kind).toBeLessThan(r.before.delay + 2);
      expect(r.maxLag, kind).toBeLessThan(r.normalLag + 10);
      expect(r.rtt, kind).toBeLessThan(r.before.rtt + 15);
      // and the starvation it caused leaves the queue target at two.
      expect(r.target, kind).toBeCloseTo(2, 6);
    }
    // After the stall rule (the default), the network's stall costs what a hitch does: the
    // snapshot ending it and the backlog behind it stay out of the jitter and the interpolation
    // offset, and the pong it held counts as late.
    expect(stall.before).toEqual(old.before);
    expect(Math.abs(stall.soon.rtt - stall.before.rtt)).toBeLessThan(5);
    expect(stall.soon.jitter).toBeLessThan(stall.before.jitter + 1);
    expect(stall.soon.delay).toBeLessThan(stall.before.delay + 2);
    expect(stall.maxLag).toBeLessThan(stall.normalLag + 10);
    expect(stall.rtt).toBeLessThan(stall.before.rtt + 15);
  });

  it('recovers within a second of a stall of the network or the server', () => {
    // Each stall starts as the first pong after 5 s leaves the server, and runs twice: before the
    // stall rule (stallMs: Infinity, the old behaviour) and after it (the default). The network
    // holds the frames both ways, then lets the backlog through; the server stops, then drops the
    // ticks it cannot catch up on, so its tick jumps back.
    const run = (
      kind: 'network' | 'server',
      ms: number,
      lag: LagOptions,
      clock?: ServerClockOptions,
    ) => {
      const rig = new Rig({ lag, clock, mode: 'still', seed: lag.seed });
      const { client, server } = rig;
      const s = client.stats;
      const interp = client.interpolation;
      const read = () => ({ rtt: s.rttMs, jitter: s.jitterMs, delay: s.interpDelayMs });
      // How far behind the newest snapshot the others are drawn, ms.
      const lagMs = () => (interp.newestTick - interp.renderTick) * TICK_MS;
      rig.run(4000);
      const normal = { min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY };
      rig.run(1000, () => {
        normal.min = Math.min(normal.min, lagMs());
        normal.max = Math.max(normal.max, lagMs());
      });
      const pongs = server.pongs;
      while (server.pongs === pongs) rig.frame(); // a pong is on its way back
      const pre = read();
      const jumps = client.clock.jumps;
      const end = rig.clock.now() + ms;
      if (kind === 'server') server.stall(ms);
      else rig.link.stall(ms);
      let r = interp.renderTick;
      let leaps = 0;
      let peak = Number.NEGATIVE_INFINITY;
      let maxDelay = 0;
      let pinnedMs = 0;
      const late = { min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY };
      const each = () => {
        const now = rig.clock.now();
        if (Math.abs(interp.renderTick - r) > 15) leaps++; // R jumped
        r = interp.renderTick;
        if (now <= end) return;
        peak = Math.max(peak, lagMs());
        maxDelay = Math.max(maxDelay, s.interpDelayMs);
        if (s.interpDelayMs >= 190) pinnedMs = now - end;
        if (now < end + 1000) return;
        late.min = Math.min(late.min, lagMs());
        late.max = Math.max(late.max, lagMs());
      };
      rig.run(end + 1000 - rig.clock.now(), each);
      const soon = read();
      rig.run(end + 3000 - rig.clock.now(), each);
      return {
        pre,
        soon,
        later: read(),
        normal,
        peak,
        late,
        last: lagMs(),
        leaps,
        maxDelay,
        pinnedMs,
        jumps: client.clock.jumps - jumps,
        stalls: client.clock.stalls,
      };
    };
    // The margins sit over what the estimates wander with no stall over the same spans (20 seeds,
    // at 80 ± 20 and 150 ± 40): the RTT up to 11 and 17 ms, the jitter 3 and 6 ms (the delay twice
    // that), and the lag 13 and 21 ms out of its range in the second before the stall.
    for (const [rtt, jitter, tol] of [
      [80, 20, { rtt: 15, jitter: 5, delay: 10, lag: 20 }],
      [150, 40, { rtt: 25, jitter: 8, delay: 16, lag: 30 }],
    ] as const) {
      for (const [kind, ms] of [
        ['network', 500],
        ['network', 1500],
        ['network', 3000],
        ['server', 300],
        ['server', 1500],
        ['server', 3000],
      ] as const) {
        const lag = rttLag(rtt, jitter, 1);
        const before = run(kind, ms, lag, { stallMs: Number.POSITIVE_INFINITY });
        const after = run(kind, ms, lag);
        const at = `${kind} stall of ${ms} ms at ${rtt} ± ${jitter}`;
        const b = `${at}, before`;
        const a = `${at}, after`;
        expect(after.pre, at).toEqual(before.pre);
        // Before the stall rule: the stall's gap raises the jitter and so the delay. The pong a
        // network stall holds raises the RTT, and the backlog drags R back, by a jump from 1.5 s
        // on. A server stall of 1.5 s or more holds a ping too, and pins the delay at its cap.
        expect(before.maxDelay, b).toBeGreaterThan(before.pre.delay + 20);
        if (kind === 'network' || ms >= 1500) {
          expect(before.soon.rtt, b).toBeGreaterThan(before.pre.rtt + 50);
        }
        if (kind === 'network') {
          expect(before.peak, b).toBeGreaterThan(before.normal.max + 35);
          if (ms >= 1500) expect(before.leaps, b).toBeGreaterThan(0);
        } else if (ms >= 1500) {
          expect(before.maxDelay, b).toBe(200);
          expect(before.pinnedMs, b).toBeGreaterThan(200);
        }
        // After it, the stall is singled out once and kept out of the RTT, the jitter and the
        // interpolation offset: within a second all is back where it was, R having jumped only to
        // re-anchor on the ticks the server dropped.
        expect(after.stalls, a).toBe(1);
        expect(after.leaps, a).toBeLessThanOrEqual(kind === 'server' ? 1 : 0);
        expect(Math.abs(after.soon.rtt - after.pre.rtt), a).toBeLessThan(tol.rtt);
        expect(Math.abs(after.later.rtt - after.pre.rtt), a).toBeLessThan(tol.rtt);
        expect(Math.abs(after.soon.jitter - after.pre.jitter), a).toBeLessThan(tol.jitter);
        expect(Math.abs(after.soon.delay - after.pre.delay), a).toBeLessThan(tol.delay);
        expect(after.maxDelay, a).toBeLessThan(after.pre.delay + tol.delay);
        expect(after.peak, a).toBeLessThan(after.normal.max + tol.lag);
        expect(after.late.max, a).toBeLessThan(after.normal.max + tol.lag);
        if (kind === 'server' && ms === 300 && rtt === 150) {
          // A pong brackets the server's tick within about ±8 ticks here, so the 14 this stall
          // drops are often seen late or not at all, as before the rule: R runs ahead of the
          // newest snapshot until the arrival offset eases, which takes a second or two.
          expect(after.jumps, a).toBeLessThanOrEqual(1);
          expect(after.last, a).toBeGreaterThan(after.normal.min - tol.lag);
        } else {
          expect(after.jumps, a).toBe(kind === 'server' ? 1 : 0);
          expect(after.late.min, a).toBeGreaterThan(after.normal.min - tol.lag);
        }
      }
    }
  });

  it('refills the server queue after a hitch rather than send the ticks it held up', () => {
    // The server's queue runs dry during the hitch, and the ticks it missed are gone: sent late,
    // they would only queue up, delaying the input until the client skipped as many ticks again,
    // the player standing still meanwhile.
    for (const [kind, ms] of [
      ['hitch', 150],
      ['hitch', 600],
      ['hitch, update first', 150],
    ] as const) {
      const rig = new Rig({ lag: rttLag(80, 20, 23), mode: 'walk' });
      const { client, server } = rig;
      rig.run(4500);
      const prefill = client.clock.prefill;
      const frames = server.frameSizes[0]?.length ?? 0;
      const skipped = client.stats.skippedTicks;
      const end = rig.clock.now() + ms;
      rig.link.stall(ms);
      if (kind === 'hitch') rig.clock.advanceTo(end);
      else {
        rig.clock.advanceTo(end - 1);
        client.update(rig.clock.now());
      }
      let depth = 0;
      rig.run(3000, () => {
        depth = Math.max(depth, client.stats.inputQueueDepth);
      });
      const label = `${kind}, ${ms} ms`;
      expect(Math.max(...(server.frameSizes[0] ?? []).slice(frames)), label).toBe(prefill);
      expect(client.stats.skippedTicks, label).toBe(skipped);
      expect(depth, label).toBeLessThanOrEqual(prefill + 2);
    }
  });

  it('treats gaps under 1 s apart as the frame rate, whose starvation deepens the queue', () => {
    // A slow device: 8 frames a second, the frames coming in during each 120 ms render handled in
    // one burst after it (the stall holds the commands going out as well, which only shifts them).
    const rig = new Rig({ lag: rttLag(80, 20, 24) });
    const { client } = rig;
    const s = client.stats;
    rig.run(4500);
    const before = s.rttMs;
    let maxTarget = 0;
    const end = rig.clock.now() + 4000;
    while (rig.clock.now() < end) {
      rig.link.stall(120);
      rig.clock.advanceTo(rig.clock.now() + 125);
      client.update(rig.clock.now());
      maxTarget = Math.max(maxTarget, s.queueTarget);
    }
    // Only the first gap is a hitch. The RTT and the jitter go on measuring the rest, and the
    // starvation they cause raises the queue target (about 3 here; 2 throughout if every gap were
    // excused).
    expect(s.rttMs).toBeGreaterThan(before + 50);
    expect(s.jitterMs).toBeGreaterThan(20);
    expect(maxTarget).toBeGreaterThan(2.5);
  });

  it('shows a sane round trip within a second of a cold join that held a quick pong 5 s', () => {
    // A cold tab's first frames: a hitch, then a 5 s gap too soon after it to count as one, which
    // holds up the pong to the second quick ping so that it comes as on time. The quick pings
    // after it go out once the tab runs again, and come back fast.
    const rig = new Rig({ lag: rttLag(40, 0, 31), mode: 'still' });
    const { client, server } = rig;
    const clock = client.clock;
    const handled: { rtt: number; late: boolean }[] = [];
    const onPong = clock.onPong.bind(clock);
    clock.onPong = (clientTime, serverTicks, nowMs, late = false) => {
      handled.push({ rtt: nowMs - clientTime, late });
      onPong(clientTime, serverTicks, nowMs, late);
    };
    while (!clock.synced) rig.frame();
    rig.link.stall(150);
    rig.clock.advanceTo(rig.clock.now() + 150);
    const pongs = server.pongs;
    while (server.pongs === pongs) rig.frame(); // the second pong is on its way back
    rig.link.stall(5000);
    rig.clock.advanceTo(rig.clock.now() + 5000);
    let worst = 0;
    rig.run(1000, () => {
      worst = Math.max(worst, client.stats.rttMs);
    });
    expect(handled.filter((p) => p.rtt > 5000 && !p.late)).toHaveLength(1);
    expect(handled.length).toBeGreaterThanOrEqual(5);
    // Smoothed from the first pong, the RTT would read about 1 s at once and 0.5 s a second on.
    expect(worst).toBeLessThan(50);
  });

  it('reports a refused join with its close info', () => {
    const rig = new Rig({ lag: rttLag(40, 0, 22) });
    rig.server.refuse = CloseCode.ROOM_FULL;
    rig.run(500);
    expect(rig.client.phase).toBe('closed');
    expect(rig.closes).toEqual([{ code: 4004, reason: 'refused', info: closeInfo(4004) }]);
    expect(rig.closes[0]?.info.action).toBe('quick-play');
    expect(rig.welcomes).toEqual([]);
  });
});

const env = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } })
  .process?.env;
const diag = (globalThis as unknown as { console: { log(...args: unknown[]): void } }).console;

// NETCODE_MEASURE=1 pnpm exec vitest run packages/netcode/test/client.test.ts
describe.runIf(env?.NETCODE_MEASURE === '1')('queue depth measurement', () => {
  const profiles: [string, LagOptions][] = [
    ['80/20', rttLag(80, 20)],
    ['150/40', rttLag(150, 40)],
  ];
  const seeds = [1, 2, 3, 4, 5];

  it('steady play by jitter gain, and a fixed 2', { timeout: 600_000 }, () => {
    const clocks: [string, ServerClockOptions | undefined][] = [
      ['gain 2', { jitterGain: 2 }],
      ['gain 1', { jitterGain: 1 }],
      ['gain 0 (default)', undefined],
      ['fixed 2', { maxQueueTarget: 2 }],
    ];
    const spiky: [string, LagOptions][] = [
      ['80/20 + 50 ms stall every 2 s', { ...rttLag(80, 20), stallEveryMs: 2000, stallMs: 50 }],
      ['150/40 + 80 ms stall every 2 s', { ...rttLag(150, 40), stallEveryMs: 2000, stallMs: 80 }],
      ['80/20 + 120 ms stall every 1 s', { ...rttLag(80, 20), stallEveryMs: 1000, stallMs: 120 }],
    ];
    for (const [lagName, lag] of [...profiles, ...spiky]) {
      for (const [clockName, clock] of clocks) {
        const rows = seeds.map((seed) => steady(lag, clock, seed, 120));
        const runs = new Map<number, number>();
        for (const r of rows) for (const [k, v] of r.runs) runs.set(k, (runs.get(k) ?? 0) + v);
        const avg = (f: (r: Steady) => number): number => round(mean(rows.map(f)));
        const row = {
          queue: avg((r) => r.queue),
          target: avg((r) => r.target),
          starvedTicksPerMin: avg((r) => r.starvedTicksPerMin),
          starvedSnapsPerMin: avg((r) => r.starvedSnapshotsPerMin),
          runs: Object.fromEntries([...runs].sort((a, b) => a[0] - b[0])),
          rewindMs: avg((r) => r.rewindMs),
          uplinkMs: avg((r) => r.uplinkMs),
          renderLagMs: avg((r) => r.renderLagMs),
          interpMs: avg((r) => r.interpMs),
          rttMs: avg((r) => r.rttMs),
          dropped: Math.max(...rows.map((r) => r.dropped)),
          corrections: rows.map((r) => r.corrections),
          errorMax: round(Math.max(...rows.map((r) => r.errorMax)), 4),
          emptySteps: rows.map((r) => r.emptySteps),
        };
        diag.log(`${lagName} | ${clockName} | ${JSON.stringify(row)}`);
      }
    }
  });

  it('server stalls against network stalls', { timeout: 600_000 }, () => {
    for (const [lagName, lag] of profiles) {
      for (const kind of ['server', 'network'] as const) {
        for (const ms of [300, 1100, 1500, 3000]) {
          for (const seed of seeds.slice(0, 3)) {
            const row = serverStallRun(lag, kind, ms, seed);
            diag.log(`${lagName} | ${kind} ${ms} | seed ${seed} | ${JSON.stringify(row)}`);
          }
        }
      }
    }
  });

  it('one stall, held still for 12 or 15 ticks or for as long as it lasts', {
    timeout: 600_000,
  }, () => {
    for (const [lagName, lag] of profiles) {
      for (const holdTicks of [12, 15, Number.POSITIVE_INFINITY]) {
        for (const ms of [100, 150, 200, 250, 300, 400, 500, 1000]) {
          const rows = seeds.map((seed) => stallRun(lag, ms, holdTicks, seed));
          const row = {
            longestRun: Math.max(...rows.map((r) => r.longestRun)),
            starved: rows.map((r) => r.starvedTicks),
            empty: rows.map((r) => r.emptySteps),
            corrections: rows.map((r) => r.corrections),
            errorMax: round(Math.max(...rows.map((r) => r.errorMax)), 3),
            snapped: rows.map((r) => r.snapped),
            dropped: Math.max(...rows.map((r) => r.dropped)),
            target: round(mean(rows.map((r) => r.target))),
          };
          diag.log(`${lagName} | hold ${holdTicks} | stall ${ms} | ${JSON.stringify(row)}`);
        }
      }
    }
  });
});
