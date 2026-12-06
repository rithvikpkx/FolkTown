/**
 * NetClient: one player's connection to a game server Room.
 *
 * The host drives it: `update(nowMs)` once per frame in the browser, or on a timer in Node; it
 * starts no timers of its own. Frames are handled as they arrive (so arrival times are exact),
 * while every callback and the reconciliation run inside `update`, in arrival order.
 *
 * Per update: deliver queued messages and events; reconcile the newest own state; advance the
 * other players' interpolation; then, while joined and not away, produce one command per elapsed
 * tick (sped up or slowed by up to 3% to keep the server's queue at its target), predict each, and
 * send them in one frame; send a ping when due; refresh `stats`.
 *
 * Events report what just happened; the snapshots, the match and the roster hold the state. An
 * event whose snapshot is over 1 s behind both the server's time and the newest snapshot at the
 * update that would deliver it is dropped instead, and at most 256 wait for an update: a hidden tab
 * stops the updates while the snapshots keep coming, and on its return their events would all fire
 * in one frame. Welcome, match, roster and close are always delivered.
 *
 * After a stall the server drops the ticks it could not catch up on, so its tick falls behind the
 * time. A pong shows it (ServerClock.jumps): the clock starts over from it and pings again at once,
 * and the next snapshot re-anchors the interpolation. Until then the newest snapshot bounds the
 * staleness cut, as the time estimate runs ahead. The snapshots the clock holds after a stall of
 * the network or the server (ServerClock.held) stay out of the interpolation offset, as late ones.
 *
 * Command seqs start at 1 on every link (join and resume); the first snapshot after a welcome
 * carries teleport and re-bases the prediction.
 *
 * A main-thread hitch (over 100 ms with neither an update nor a frame: a long task or frame, such
 * as a shader compile) holds up the frames that arrive meanwhile, which are then handled in one
 * burst. Frames handled up to 100 ms after one are late: their arrival times stay out of the RTT,
 * the jitter and the interpolation offset. No commands went out during it either: the next update
 * refills the server's queue to its target rather than send the ticks missed, which would only
 * queue up, and the starvation the server reports for a round trip after does not raise the queue
 * target. Only a gap after a second of smooth running is a hitch: gaps closer together are a slow
 * device's frame rate, which the samples and the queue target keep following.
 */

import {
  CloseCode,
  type CloseInfo,
  CodecError,
  closeInfo,
  createNetEvent,
  createServerFrame,
  decodeServerFrame,
  EventType,
  encodeClientMessage,
  encodeCommands,
  encodePing,
  type JoinRequest,
  MAX_COMMANDS_PER_MESSAGE,
  MAX_OWN_STATE_BYTES,
  MAX_REWIND_MS,
  type MatchInfo,
  MsgType,
  type NetEvent,
  PROTOCOL_VERSION,
  parseServerMessage,
  quantizeCommand,
  type RosterEntry,
  type Snapshot,
  type WelcomeMessage,
  Writer,
} from '@folktown/shared/net';
import {
  type Command,
  copyCommand,
  createCommand,
  DEFAULT_TUNING,
  type MoveWorld,
  type PlayerState,
  type StepEvents,
  type Tuning,
  type Vec3,
} from '@folktown/sim/saltline';
import { ServerClock, type ServerClockOptions } from './clock.ts';
import { Interpolator, type InterpolatorOptions, type RemoteView } from './interpolation.ts';
import { COMMAND_RING, Predictor } from './prediction.ts';
import { createNetStats, type ErrorStats, type NetStats } from './stats.ts';
import { frameBytes, type Transport } from './transport.ts';

/**
 * Fills a command from the current input. The command arrives holding the previous command's
 * input (seq already set); set `moveX`, `moveZ` (−1..1), `yaw`, `pitch` (radians) and `buttons`
 * (`Btn` bits). Leave `seq` and `viewTick` alone.
 */
export type InputSampler = (cmd: Command, nowMs: number) => void;

/** What the hello carries besides the protocol version and resume token. */
export interface HelloOptions {
  /** The name as typed; the server cleans it. */
  name: string;
  join: JoinRequest;
  /** Client build id, 1–64 of `[A-Za-z0-9._+-]`. */
  build: string;
  /** Collision world hash, lowercase hex. */
  world: string;
  /** A resume token from an earlier welcome, to take a held seat back. */
  resume?: string | null;
}

/** Callbacks, all called from inside `update`. Every one is optional. */
export interface NetClientEvents {
  /** Seated. `resumed`: the same seat as before the link dropped. */
  welcome?(welcome: WelcomeMessage, resumed: boolean): void;
  match?(match: MatchInfo): void;
  roster?(roster: readonly RosterEntry[]): void;
  /**
   * Every snapshot event, in order, unless over 1 s old by the update (`STALE_EVENT_MS`). `ev` is
   * valid during the call only.
   */
  event?(ev: Readonly<NetEvent>, tick: number): void;
  /** A HIT by this player (hit marker). */
  hit?(ev: Readonly<NetEvent>, tick: number): void;
  /** A HIT on this player (damage indicator; `ev.dir` points at the source). */
  damage?(ev: Readonly<NetEvent>, tick: number): void;
  /** Any ELIMINATION (event feed). */
  elimination?(ev: Readonly<NetEvent>, tick: number): void;
  /**
   * A new tick was predicted (never called for replays): play its sounds and add its weapon
   * kick to the camera once.
   */
  predicted?(ev: StepEvents, state: PlayerState, cmd: Command): void;
  /** A snapshot's own state differed from the prediction. */
  reconciled?(errorM: number, ack: number, snapped: boolean): void;
  /** The link closed (from either side). `info.action` says what to offer the player. */
  close?(code: number, reason: string, info: CloseInfo): void;
}

export interface NetClientOptions {
  transport: Transport;
  hello: HelloOptions;
  /** The collision world, for prediction. */
  world: MoveWorld;
  input: InputSampler;
  /** Monotonic time, ms, from the same clock as `update`'s argument. */
  now: () => number;
  events?: NetClientEvents;
  /** Tuning until the welcome brings the server's (DEFAULT_TUNING). */
  tuning?: Readonly<Tuning>;
  /** Most ticks produced in one update; the rest of a long frame is dropped (8). */
  maxTicksPerUpdate?: number;
  /** Predict the weapon too (true). */
  weapons?: boolean;
  /** Called after each snapshot whose own state differed from the prediction. */
  onCorrection?: (errorM: number, ack: number) => void;
  /** Stop producing commands while no snapshot has arrived for this long, ms (200). */
  stallPauseMs?: number;
  clock?: ServerClockOptions;
  interpolation?: InterpolatorOptions;
  /** Correction blend time (100 ms) and snap distance (2 m). */
  prediction?: { blendMs?: number; snapDistance?: number };
}

export type NetPhase = 'connecting' | 'joined' | 'closed';

/** Over this long with neither an update nor a frame, the main thread was blocked, ms. */
const HITCH_MS = 100;
/** Frames handled this soon after a hitch had waited behind it, ms. */
const LATE_MS = 100;
/** A gap counts as a hitch only after this long without one; closer ones are the frame rate, ms. */
const SMOOTH_MS = 1000;
/**
 * An event whose snapshot is this far behind both the server's time and the newest snapshot by the
 * update is dropped, ms.
 */
export const STALE_EVENT_MS = 1000;
/** Most events queued for the next update: past it the stale ones go, then the oldest. */
export const MAX_QUEUED_EVENTS = 256;

type Notice =
  | { kind: 'welcome'; msg: WelcomeMessage; resumed: boolean }
  | { kind: 'match'; match: MatchInfo }
  | { kind: 'roster'; roster: RosterEntry[] }
  | { kind: 'event'; ev: NetEvent; tick: number }
  | { kind: 'close'; code: number; reason: string };

/** `raw` merged over `base`: only keys `base` has, only values of the same type. */
function mergeValue(base: unknown, raw: unknown): unknown {
  if (typeof base === 'number') return typeof raw === 'number' && Number.isFinite(raw) ? raw : base;
  if (typeof base === 'boolean') return typeof raw === 'boolean' ? raw : base;
  if (base !== null && typeof base === 'object' && !Array.isArray(base)) {
    const src =
      raw !== null && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(base)) {
      out[key] = mergeValue((base as Record<string, unknown>)[key], src[key]);
    }
    return out;
  }
  return base;
}

/**
 * The welcome's tuning over `base`: keys the client doesn't know are ignored, and a value of the
 * wrong type keeps the client's.
 */
export function mergeTuning(raw: unknown, base: Readonly<Tuning> = DEFAULT_TUNING): Tuning {
  return mergeValue(base, raw) as Tuning;
}

function copyEvent(src: NetEvent): NetEvent {
  const ev = createNetEvent();
  ev.type = src.type;
  ev.target = src.target;
  ev.actor = src.actor;
  ev.damage = src.damage;
  ev.dir = src.dir;
  ev.head = src.head;
  ev.lethal = src.lethal;
  ev.cause = src.cause;
  ev.weapon = src.weapon;
  ev.ticks = src.ticks;
  return ev;
}

export class NetClient {
  /** Statistics, updated in place at the end of every update. */
  readonly stats: NetStats = createNetStats();
  readonly predictor: Predictor;
  readonly interpolation: Interpolator;
  readonly clock: ServerClock;
  phase: NetPhase = 'connecting';
  /** Own slot, 0..15; -1 before the first welcome. */
  id = -1;
  /** Room code; empty before the first welcome. */
  room = '';
  privateRoom = false;
  match: MatchInfo | null = null;
  roster: RosterEntry[] = [];
  /** The newest resume token (each welcome rotates it). */
  resumeToken: string | null;
  /** The tuning in force: the server's, merged over the client's. */
  tuning: Readonly<Tuning>;
  input: InputSampler;
  events: NetClientEvents;
  /** True between `away()` and `back()`. */
  isAway = false;

  private transport: Transport;
  private readonly hello: HelloOptions;
  private readonly baseTuning: Readonly<Tuning>;
  private readonly now: () => number;
  private readonly maxTicks: number;
  private readonly stallPauseMs: number;
  private readonly onCorrection: ((errorM: number, ack: number) => void) | null;
  private readonly writer = new Writer(128);
  private readonly frame = createServerFrame();
  private readonly cmds: Command[];
  private readonly lastInput: Command = createCommand();
  private readonly correctionOut: Vec3 = { x: 0, y: 0, z: 0 };
  private notices: Notice[] = [];
  private queuedEvents = 0;
  private seq = 0;
  // Ticks owed to the command stream, fractional (whole ticks stay exact after a refill).
  private acc = 0;
  private lastUpdate = Number.NaN;
  // The next produce adds no elapsed time (the queue was just refilled).
  private dtReset = true;
  private skipPending = 0;
  private stalled = false;
  private lastHeard = Number.NaN;
  private joinedOnce = false;
  // Main-thread hitches (see `active`).
  private lastActive = Number.NaN;
  private lastGap = Number.NEGATIVE_INFINITY;
  private lateUntil = Number.NEGATIVE_INFINITY;
  private excuseUntil = Number.NEGATIVE_INFINITY;
  // A hitch held up the commands: the next produce refills the server's queue instead.
  private hitched = false;
  // The newest own state, waiting for the next update.
  private readonly own = new Uint8Array(MAX_OWN_STATE_BYTES);
  private readonly ownView = new DataView(this.own.buffer);
  private ownLength = 0;
  private ownAck = 0;
  private ownTeleport = false;
  private ownPending = false;
  // The last attack, for the rewind estimate.
  private attackSeq = 0;
  private attackViewTick = 0;
  private attackPending = false;
  // Statistics windows.
  private winStart = Number.NaN;
  private winSnaps = 0;
  private winIn = 0;
  private winOut = 0;
  private frameMs = 0;

  constructor(options: NetClientOptions) {
    this.now = options.now;
    this.hello = { ...options.hello };
    this.resumeToken = options.hello.resume ?? null;
    this.input = options.input;
    this.events = options.events ?? {};
    this.baseTuning = options.tuning ?? DEFAULT_TUNING;
    this.tuning = this.baseTuning;
    this.maxTicks = Math.min(
      MAX_COMMANDS_PER_MESSAGE,
      Math.max(1, Math.floor(options.maxTicksPerUpdate ?? MAX_COMMANDS_PER_MESSAGE)),
    );
    this.stallPauseMs = options.stallPauseMs ?? 200;
    this.onCorrection = options.onCorrection ?? null;
    this.clock = new ServerClock(options.clock);
    this.interpolation = new Interpolator(options.interpolation);
    this.predictor = new Predictor({
      world: options.world,
      tuning: this.tuning,
      weapons: options.weapons ?? true,
      blendMs: options.prediction?.blendMs,
      snapDistance: options.prediction?.snapDistance,
    });
    this.cmds = Array.from({ length: MAX_COMMANDS_PER_MESSAGE }, createCommand);
    this.transport = options.transport;
    this.attach(this.transport);
    this.sendHello(this.hello.join);
  }

  /** The predicted local player. */
  get state(): PlayerState {
    return this.predictor.state;
  }

  /** The local player has a server state (prediction runs): draw it from now on. */
  get ready(): boolean {
    return this.predictor.hasState;
  }

  /** Other players as drawn this frame, by slot (the own slot is never visible). */
  get remotes(): readonly RemoteView[] {
    return this.interpolation.views;
  }

  /** Prediction errors at each snapshot, m (`p50`, `p99`, `max`, `count`). */
  get errors(): ErrorStats {
    return this.predictor.errors;
  }

  /** The correction still blending out of the drawn position, m (shared object). */
  get correction(): Readonly<Vec3> {
    return this.predictor.correction(this.lastUpdate, this.correctionOut);
  }

  /** Commands sent and not yet applied by the server. */
  get pendingCommands(): number {
    return this.predictor.pending;
  }

  /** Where to draw the local player this frame (feet), between ticks and with blending. */
  renderPosition(out: Vec3): Vec3 {
    const alpha = Math.min(1, Math.max(0, this.acc));
    return this.predictor.renderPosition(alpha, this.lastUpdate, out);
  }

  /** Runs the client up to `nowMs`; call once per frame. */
  update(nowMs: number): void {
    const t0 = this.now();
    this.active(t0);
    this.dispatch(t0);
    if (this.ownPending) {
      this.ownPending = false;
      const teleport = this.ownTeleport;
      this.ownTeleport = false;
      const p = this.predictor;
      const error = p.reconcile(this.ownAck, this.ownView, this.ownLength, teleport, nowMs);
      if (p.lastCorrected) {
        this.onCorrection?.(error, this.ownAck);
        this.events.reconciled?.(error, this.ownAck, p.lastSnapped);
      }
    }
    this.interpolation.sample(nowMs, this.clock.jitterMs);
    if (this.phase === 'joined') {
      this.produce(nowMs);
      if (this.clock.pingDue(nowMs)) this.send(encodePing(this.writer, this.now()));
    }
    this.lastUpdate = nowMs;
    this.updateStats(nowMs);
    const spent = this.now() - t0 + this.frameMs;
    this.frameMs = 0;
    this.stats.netcodeMsPerFrame += (spent - this.stats.netcodeMsPerFrame) * 0.1;
  }

  /** The tab was hidden: stop sending commands; the server holds the player still. */
  away(): void {
    if (this.isAway) return;
    this.isAway = true;
    if (this.phase === 'joined') this.sendText(encodeClientMessage({ t: 'away' }));
  }

  /** The tab is visible again. */
  back(): void {
    if (!this.isAway) return;
    this.isAway = false;
    if (this.phase !== 'joined') return;
    this.sendText(encodeClientMessage({ t: 'back' }));
    this.restartQueue(this.now());
  }

  /** Leaves on purpose: the server frees the seat. Reports close 1000 on the next update. */
  leave(): void {
    if (this.phase === 'closed') return;
    if (this.phase === 'joined') this.sendText(encodeClientMessage({ t: 'leave' }));
    this.closeLocal(CloseCode.NORMAL, 'left');
  }

  /** Closes without leaving (the seat is held for a resume). Reports close 1000. */
  close(): void {
    if (this.phase === 'closed') return;
    this.closeLocal(CloseCode.NORMAL, 'closed');
  }

  /**
   * Continues on a new link after a drop: sends a hello with the newest resume token for the same
   * Room. Seqs restart at 1; pending commands are dropped.
   */
  resume(transport: Transport): void {
    const old = this.transport;
    old.onMessage(null);
    old.onClose(null);
    old.close(CloseCode.NORMAL, 'resume');
    this.transport = transport;
    this.phase = 'connecting';
    this.seq = 0;
    this.predictor.clearCommands();
    this.ownPending = false;
    this.ownTeleport = false;
    this.attackPending = false;
    this.attach(transport);
    const join: JoinRequest =
      this.room !== '' ? { kind: 'room', code: this.room } : this.hello.join;
    this.sendHello(join);
  }

  // -------------------------------------------------------------------------------------------
  // Incoming

  private attach(t: Transport): void {
    t.onMessage((data) => this.onFrame(t, data));
    t.onClose((code, reason) => {
      if (t !== this.transport || this.phase === 'closed') return;
      this.phase = 'closed';
      this.notices.push({ kind: 'close', code, reason });
    });
  }

  private onFrame(t: Transport, data: ArrayBuffer | string): void {
    if (t !== this.transport || this.phase === 'closed') return;
    const start = this.now();
    const late = this.active(start);
    this.winIn += frameBytes(data);
    try {
      if (typeof data === 'string') this.onText(data, start);
      else this.onBinary(data, start, late);
    } catch (err) {
      if (!(err instanceof CodecError)) throw err;
      this.closeLocal(CloseCode.PROTOCOL_ERROR, `protocol error: ${err.code}`);
    }
    this.frameMs += this.now() - start;
  }

  /**
   * Netcode runs at `t` (an update or a frame). A gap over HITCH_MS since it last ran is a hitch if
   * none came in the SMOOTH_MS before it. After a hitch, the frames handled in the next LATE_MS had
   * queued behind it, and the server starves for want of the commands it held up until they reach
   * it, a round trip on. Returns whether a frame handled now is late.
   */
  private active(t: number): boolean {
    if (t - this.lastActive > HITCH_MS) {
      if (this.lastActive - this.lastGap >= SMOOTH_MS) {
        this.lateUntil = t + LATE_MS;
        const rtt = this.clock.rttMs;
        this.excuseUntil = t + (Number.isNaN(rtt) ? 300 : rtt) + LATE_MS;
        this.hitched = true;
      }
      this.lastGap = t;
    }
    this.lastActive = t;
    return t < this.lateUntil;
  }

  private onText(raw: string, nowMs: number): void {
    const msg = parseServerMessage(raw);
    if (msg.t === 'welcome') {
      this.onWelcome(msg, nowMs);
    } else if (msg.t === 'match') {
      this.match = msg.match;
      this.predictor.matchSeed = msg.match.seed >>> 0;
      this.notices.push({ kind: 'match', match: msg.match });
    } else {
      this.roster = msg.roster;
      this.notices.push({ kind: 'roster', roster: msg.roster });
    }
  }

  private onWelcome(msg: WelcomeMessage, nowMs: number): void {
    const resumed = this.joinedOnce && msg.id === this.id && msg.room === this.room;
    this.id = msg.id;
    this.room = msg.room;
    this.privateRoom = msg.private;
    this.match = msg.match;
    this.roster = msg.roster;
    this.resumeToken = msg.resume;
    this.tuning = mergeTuning(msg.tuning, this.baseTuning);
    const p = this.predictor;
    p.tuning = this.tuning;
    p.matchSeed = msg.match.seed >>> 0;
    p.ownSlot = msg.id;
    if (resumed) p.clearCommands();
    else p.reset();
    if (!resumed) {
      this.interpolation.reset();
      this.clock.reset();
    }
    this.interpolation.setOwnSlot(msg.id);
    this.clock.start(nowMs, msg.tick);
    this.seq = 0;
    this.phase = 'joined';
    this.joinedOnce = true;
    this.lastHeard = nowMs;
    this.stalled = false;
    this.restartQueue(nowMs);
    if (this.isAway) this.sendText(encodeClientMessage({ t: 'away' }));
    this.notices.push({ kind: 'welcome', msg, resumed });
  }

  private onBinary(data: ArrayBuffer, nowMs: number, late: boolean): void {
    const type = decodeServerFrame(data, this.frame);
    if (type === MsgType.PONG) {
      const pong = this.frame.pong;
      const jumps = this.clock.jumps;
      this.clock.onPong(pong.clientTime, pong.tick + pong.phase, nowMs, late);
      // The server's tick jumped against the time, and its snapshots' ticks with it.
      if (this.clock.jumps !== jumps) this.interpolation.reanchor();
    } else if (type === MsgType.SNAP && this.phase === 'joined') {
      this.onSnapshot(this.frame.snapshot, nowMs, late);
    }
  }

  private onSnapshot(s: Snapshot, nowMs: number, late: boolean): void {
    this.lastHeard = nowMs;
    this.winSnaps++;
    // Starvation reported by the burst that ends a stall, or for a round trip after a hitch, is not
    // jitter a deeper queue would absorb.
    const starved =
      s.starved && s.ack > 0 && !this.isAway && !this.stalled && nowMs >= this.excuseUntil;
    this.clock.onSnapshot(s.tick, s.queue, starved, nowMs, late);
    let respawned = 0;
    for (let i = 0; i < s.eventCount; i++) {
      const ev = s.events[i] as NetEvent;
      if (ev.type === EventType.RESPAWN && ev.target < 32) respawned |= 1 << ev.target;
      if (this.queuedEvents >= MAX_QUEUED_EVENTS) this.dropEvents(nowMs);
      this.notices.push({ kind: 'event', ev: copyEvent(ev), tick: s.tick });
      this.queuedEvents++;
    }
    // Snapshots the clock holds after a stall stay out of the offset, as late ones do.
    const asLate = late || this.clock.held;
    this.interpolation.push(s.tick, s.players, s.playerCount, respawned, nowMs, asLate);
    if (s.ownLength > 0) {
      this.own.set(s.own.subarray(0, s.ownLength));
      this.ownLength = s.ownLength;
      this.ownAck = s.ack;
      this.ownPending = true;
    }
    if (s.teleport) this.ownTeleport = true;
    this.stats.inputQueueDepth = s.queue;
    if (this.attackPending && s.ack >= this.attackSeq) {
      this.attackPending = false;
      const appliedTick = s.tick - (s.ack - this.attackSeq);
      const ms = (appliedTick - this.attackViewTick) * this.clock.tickMs;
      this.stats.lastRewindMs = Math.min(MAX_REWIND_MS, Math.max(0, ms));
    }
  }

  /**
   * Events from snapshots before this tick are stale at `nowMs` (NaN, so none, until the clock has
   * started and a snapshot has come). The newest snapshot bounds the cut while the time estimate
   * runs ahead of the server's tick: after the server drops ticks, until a pong shows it.
   */
  private staleBefore(nowMs: number): number {
    const tick = Math.min(this.clock.serverTick(nowMs), this.interpolation.newestTick);
    return tick - STALE_EVENT_MS / this.clock.tickMs;
  }

  /** Makes room in the full event queue: drops the stale events, then the oldest down to half. */
  private dropEvents(nowMs: number): void {
    const list = this.notices;
    const before = this.staleBefore(nowMs);
    let fresh = 0;
    for (const n of list) if (n.kind === 'event' && !(n.tick < before)) fresh++;
    const keep = Math.min(fresh, MAX_QUEUED_EVENTS / 2);
    let skip = fresh - keep;
    let w = 0;
    for (const n of list) {
      if (n.kind === 'event') {
        if (n.tick < before) continue;
        if (skip > 0) {
          skip--;
          continue;
        }
      }
      list[w++] = n;
    }
    list.length = w;
    this.queuedEvents = keep;
  }

  private dispatch(nowMs: number): void {
    if (this.notices.length === 0) return;
    const list = this.notices;
    this.notices = [];
    this.queuedEvents = 0;
    const before = this.staleBefore(nowMs);
    const ev = this.events;
    for (const n of list) {
      switch (n.kind) {
        case 'welcome':
          ev.welcome?.(n.msg, n.resumed);
          break;
        case 'match':
          ev.match?.(n.match);
          break;
        case 'roster':
          ev.roster?.(n.roster);
          break;
        case 'event':
          if (n.tick < before) break;
          ev.event?.(n.ev, n.tick);
          if (n.ev.type === EventType.HIT) {
            if (n.ev.actor === this.id) ev.hit?.(n.ev, n.tick);
            if (n.ev.target === this.id) ev.damage?.(n.ev, n.tick);
          } else if (n.ev.type === EventType.ELIMINATION) {
            ev.elimination?.(n.ev, n.tick);
          }
          break;
        case 'close':
          ev.close?.(n.code, n.reason, closeInfo(n.code));
          break;
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // Outgoing

  private produce(nowMs: number): void {
    const tickMs = this.clock.tickMs;
    const last = this.lastUpdate;
    let dt = this.dtReset || Number.isNaN(last) ? 0 : Math.min(250, Math.max(0, nowMs - last));
    this.dtReset = false;
    const hitched = this.hitched;
    this.hitched = false;
    if (this.isAway) {
      this.acc = 0;
      return;
    }
    if (nowMs - this.lastHeard > this.stallPauseMs) {
      // No snapshot for a while: the link is stalled. Commands made now would reach the server in
      // one burst, past its rate limit, so hold the player instead.
      this.stalled = true;
      this.acc = 0;
      this.stats.skippedTicks += dt / tickMs;
      return;
    }
    if (this.stalled || hitched) {
      // The server's queue ran dry meanwhile, and the ticks it missed are gone: refill it to the
      // target rather than send them all at once.
      this.stalled = false;
      this.restartQueue(nowMs);
      this.dtReset = false;
      dt = 0;
    }
    this.acc += (dt * this.clock.dilation) / tickMs;
    this.skipPending += this.clock.backlogSkip(nowMs);
    let n = 0;
    while (this.acc >= 1 && n < this.maxTicks) {
      this.acc -= 1;
      if (this.skipPending > 0 || this.predictor.pending >= COMMAND_RING - 1) {
        if (this.skipPending > 0) this.skipPending--;
        this.stats.skippedTicks++;
        continue;
      }
      this.makeCommand(this.cmds[n] as Command, nowMs);
      n++;
    }
    if (this.acc >= 1) {
      const dropped = Math.floor(this.acc);
      this.acc -= dropped;
      this.stats.skippedTicks += dropped;
    }
    if (n > 0) this.send(encodeCommands(this.writer, this.cmds, n));
  }

  private makeCommand(cmd: Command, nowMs: number): void {
    copyCommand(cmd, this.lastInput);
    this.seq = (this.seq + 1) >>> 0;
    cmd.seq = this.seq;
    this.input(cmd, nowMs);
    cmd.seq = this.seq;
    const vt = this.interpolation.viewTick;
    cmd.viewTick = Number.isFinite(vt) && vt > 0 ? vt : 0;
    quantizeCommand(cmd);
    copyCommand(this.lastInput, cmd);
    const ev = this.predictor.predict(cmd, nowMs);
    if (ev.attackCount > 0) {
      this.attackSeq = cmd.seq;
      this.attackViewTick = cmd.viewTick;
      this.attackPending = true;
    }
    this.events.predicted?.(ev, this.predictor.state, cmd);
  }

  /** Refill the server queue from empty: produce the target depth at once. */
  private restartQueue(nowMs: number): void {
    this.clock.resetQueue(nowMs);
    this.acc = this.clock.prefill;
    this.dtReset = true;
    this.skipPending = 0;
  }

  private sendHello(join: JoinRequest): void {
    const h = this.hello;
    this.sendText(
      encodeClientMessage({
        t: 'hello',
        protocol: PROTOCOL_VERSION,
        build: h.build,
        world: h.world,
        name: h.name,
        join,
        resume: this.resumeToken,
      }),
    );
  }

  private sendText(text: string): void {
    this.winOut += text.length;
    this.transport.send(text);
  }

  private send(bytes: Uint8Array<ArrayBuffer>): void {
    this.winOut += bytes.byteLength;
    this.transport.send(bytes);
  }

  private closeLocal(code: number, reason: string): void {
    const t = this.transport;
    t.onMessage(null);
    t.onClose(null);
    t.close(CloseCode.NORMAL, reason);
    this.phase = 'closed';
    this.notices.push({ kind: 'close', code, reason });
  }

  private updateStats(nowMs: number): void {
    const s = this.stats;
    const c = this.clock;
    const p = this.predictor;
    s.rttMs = c.rttMs;
    s.jitterMs = c.jitterMs;
    s.interpDelayMs = this.interpolation.delayMs;
    s.serverTick = c.running ? c.serverTick(nowMs) : Number.NaN;
    s.queueTarget = c.queueTarget;
    s.dilation = c.dilation;
    s.predictionErrorM = p.lastError;
    s.corrections = p.corrections;
    s.snaps = p.snaps;
    s.underruns = this.interpolation.underruns;
    let visible = 0;
    for (const v of this.interpolation.views) if (v.visible) visible++;
    s.remotePlayers = visible;
    if (Number.isNaN(this.winStart)) {
      this.winStart = nowMs;
      return;
    }
    const span = nowMs - this.winStart;
    if (span < 1000) return;
    s.snapshotRate = (this.winSnaps * 1000) / span;
    s.bytesInPerSec = (this.winIn * 1000) / span;
    s.bytesOutPerSec = (this.winOut * 1000) / span;
    s.predictionErrorP99M = p.errors.count > 0 ? p.errors.p99 : Number.NaN;
    this.winStart = nowMs;
    this.winSnaps = 0;
    this.winIn = 0;
    this.winOut = 0;
  }
}
