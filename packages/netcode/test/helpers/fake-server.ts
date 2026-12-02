/**
 * A one-seat game server for NetClient tests, timed by an injected scheduler (a ManualClock).
 *
 * It does what connection.ts and room.ts do, as far as one client can tell:
 * - the hello: protocol check, join by Quick Play or room code, resume by token (seqs restart at
 *   1 on each link, ack goes back to 0 and the next snapshot carries teleport);
 * - token buckets with the server's limits: over-limit frames, commands and pings are dropped and
 *   counted, keeping the newest commands;
 * - a 32-command queue applied one per tick. Missing input (no link, away or an empty queue) holds
 *   the player still for up to `holdTicks` ticks, a budget that each applied command earns one tick
 *   back of and only a fresh join refills; past it the player steps room.ts's idle command (no
 *   movement or buttons, facing where the player faces). Only a linked seat in play is told it
 *   starved;
 * - every second tick a snapshot with the queue depth after the tick's dequeue, the own state and
 *   the other players; pongs with the tick and its phase; away, back and leave;
 * - a stalled thread (`stall`): no ticks run and the frames that come in wait. Then, as ticker.ts
 *   does, up to four overdue ticks run at once and the rest of the backlog is dropped, so the tick
 *   stays that many behind the time; the frames that waited are handled after, in order.
 *
 * The other players are scripted walkers on circles. Tests script the rest: events, shoves,
 * teleports, match and roster messages, closes and raw frames.
 */
import {
  CloseCode,
  COMMAND_BURST,
  COMMANDS_PER_TICK,
  CONTROL_BURST,
  CONTROL_PER_SECOND,
  CodecError,
  createClientFrame,
  createNetEvent,
  createSnapshot,
  decodeClientFrame,
  ElimCause,
  EventType,
  encodePong,
  encodeServerMessage,
  encodeSnapshot,
  type HelloMessage,
  MAX_EVENTS_PER_SNAPSHOT,
  type MatchInfo,
  MsgType,
  type NetEvent,
  PING_BURST,
  PINGS_PER_SECOND,
  PROTOCOL_VERSION,
  parseClientMessage,
  quantizeCommand,
  type RemotePlayer,
  type RosterEntry,
  type ServerMessage,
  SNAPSHOT_INTERVAL_TICKS,
  type WireCommand,
  Writer,
} from '@folktown/shared/net';
import {
  type Command,
  copyCommand,
  createCommand,
  createPlayerState,
  createStepEvents,
  DEFAULT_TUNING,
  damagePlayer,
  type PlayerState,
  Rng,
  resetPlayer,
  stepPlayer,
  stepWeapon,
  TICK_DT,
  type World,
  writePlayerState,
} from '@folktown/sim/saltline';
import type { Scheduler, Transport } from '../../src/index.ts';

export const TICK_MS = TICK_DT * 1000;
/** room.ts `COMMAND_QUEUE_LENGTH`. */
const QUEUE_LENGTH = 32;
/** room.ts `STARVE_HOLD_TICKS`. */
const HOLD_TICKS = 12;
/** connection.ts `FRAMES_PER_SECOND` and `FRAME_BURST`. */
const FRAMES_PER_SECOND = 120;
const FRAME_BURST = 30;
/** ticker.ts `maxCatchUp` (the most overdue ticks run in one wake) and `EARLY_MS`. */
const MAX_CATCH_UP = 4;
const EARLY_MS = 1;
/** Ticks out of play before the respawn. */
const RESPAWN_TICKS = 30;
const WALK_RADIUS = 8;
/** Radians per tick around the circle (4.8 m/s). */
const WALK_RATE = 0.01;

export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** A walker's pose at `tick` (fractional ticks too): a circle of 8 m about the origin. */
export function walkerPose(slot: number, tick: number, out: Pose): Pose {
  const a = tick * WALK_RATE + slot;
  out.x = WALK_RADIUS * Math.cos(a);
  out.y = 0;
  out.z = WALK_RADIUS * Math.sin(a);
  // Facing along the motion (yaw 0 looks toward −z, positive turns left).
  out.yaw = Math.atan2(Math.sin(a), -Math.cos(a));
  return out;
}

/** A token bucket, as in connection.ts. */
class Bucket {
  private readonly capacity: number;
  private readonly perMs: number;
  private tokens: number;
  private last: number;

  constructor(capacity: number, perSecond: number, now: number) {
    this.capacity = capacity;
    this.perMs = perSecond / 1000;
    this.tokens = capacity;
    this.last = now;
  }

  /** Takes up to `n` tokens and returns how many it got. */
  take(n: number, now: number): number {
    const elapsed = now - this.last;
    if (elapsed > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.perMs);
      this.last = now;
    }
    const got = Math.min(n, Math.floor(this.tokens + 1e-9));
    if (got <= 0) return 0;
    this.tokens -= got;
    return got;
  }
}

/** One connection. */
class Link {
  readonly id: number;
  readonly t: Transport;
  joined = false;
  closed = false;
  /** The newest seq seen on this connection, for the command bucket. */
  lastSeq = 0;
  readonly frames: Bucket;
  readonly commands: Bucket;
  readonly pings: Bucket;
  readonly controls: Bucket;

  constructor(id: number, t: Transport, now: number) {
    this.id = id;
    this.t = t;
    this.frames = new Bucket(FRAME_BURST, FRAMES_PER_SECOND, now);
    this.commands = new Bucket(COMMAND_BURST, COMMANDS_PER_TICK / TICK_DT, now);
    this.pings = new Bucket(PING_BURST, PINGS_PER_SECOND, now);
    this.controls = new Bucket(CONTROL_BURST, CONTROL_PER_SECOND, now);
  }
}

export interface SnapshotRecord {
  /** When it was sent, ms. */
  at: number;
  link: number;
  tick: number;
  ack: number;
  queue: number;
  starved: boolean;
  teleport: boolean;
}

export interface CommandRecord {
  /** When it was applied, ms. */
  at: number;
  link: number;
  /** The tick it was applied on. */
  tick: number;
  seq: number;
  viewTick: number;
  attacks: number;
}

export interface FakeServerOptions {
  scheduler: Scheduler;
  world: World;
  /** The client's seat (3). */
  slot?: number;
  /** Room code ('K7QX2M'). */
  room?: string;
  /** Match seed. */
  seed?: number;
  /** The tick before the first step (6000). */
  startTick?: number;
  /** Slots of the scripted walkers ([5]). */
  walkers?: readonly number[];
  /** Ticks of missing input held still before idle commands step the player (12). */
  holdTicks?: number;
}

export class FakeServer {
  readonly slot: number;
  readonly room: string;
  readonly world: World;
  readonly walkers: readonly number[];
  readonly holdTicks: number;
  readonly player: PlayerState = createPlayerState(DEFAULT_TUNING);
  tick: number;
  match: MatchInfo;
  /** Refuse the next hello with this close code (0: accept). */
  refuse = 0;
  /** Called after each tick's step, before its snapshot. */
  onTick: ((tick: number) => void) | null = null;
  /** Answer no pings (pongs lost on the way), so the client's clock learns nothing new. */
  mutePongs = false;

  /** Every hello, in order. */
  readonly hellos: HelloMessage[] = [];
  /** Control messages after the hello: 'away', 'back', 'leave'. */
  readonly controls: string[] = [];
  /** Commands accepted into the queue, by link. */
  readonly seqs: number[][] = [];
  /** Commands per command frame, by link. */
  readonly frameSizes: number[][] = [];
  /** Commands applied. */
  readonly applied: CommandRecord[] = [];
  readonly snapshots: SnapshotRecord[] = [];
  /** Ticks the seat starved on after its link's first applied command. */
  readonly starvedTicks: number[] = [];
  /** Close codes from the client's side. */
  readonly clientCloses: number[] = [];
  /** Dropped by the rate limits. */
  readonly dropped = { frames: 0, commands: 0, pings: 0, controls: 0 };
  /** Commands overwritten in a full queue. */
  overflowed = 0;
  /** Empty commands stepped once the hold budget ran out. */
  emptySteps = 0;
  /** Overdue ticks dropped after stalls (ticker.ts `skippedTicks`). */
  skippedTicks = 0;
  pongs = 0;
  welcomes = 0;

  // The seat.
  used = false;
  away = false;
  name = '';
  token = '';
  ack = 0;
  lastSeq = 0;
  teleport = false;
  starved = false;
  readonly queue: Command[] = [];
  private readonly events: NetEvent[] = [];
  private link: Link | null = null;
  private outTicks = 0;
  private hold = 0;
  private readonly lastApplied = createCommand();
  private readonly empty = createCommand();

  private readonly scheduler: Scheduler;
  private links = 0;
  private tokens = 0;
  private timer: unknown = null;
  private origin = 0;
  private due = 0;
  private lastDueAt = 0;
  private stalled = false;
  /** Frames that came in during a stall, in order. */
  private readonly held: { link: Link; data: ArrayBuffer | string }[] = [];
  private readonly writer = new Writer();
  private readonly snap = createSnapshot();
  private readonly frame = createClientFrame();
  private readonly ev = createStepEvents();
  private readonly rng = new Rng();
  private readonly pose: Pose = { x: 0, y: 0, z: 0, yaw: 0 };

  constructor(o: FakeServerOptions) {
    this.scheduler = o.scheduler;
    this.world = o.world;
    this.slot = o.slot ?? 3;
    this.room = o.room ?? 'K7QX2M';
    this.walkers = o.walkers ?? [5];
    this.holdTicks = o.holdTicks ?? HOLD_TICKS;
    this.tick = o.startTick ?? 6000;
    this.match = {
      mode: 'ffa',
      phase: 'live',
      arena: 'belltower',
      seed: (o.seed ?? 0x5a17_0002) >>> 0,
      phaseEndTick: this.tick + 36_000,
      scoreLimit: 25,
      teamScores: [0, 0],
      winner: null,
    };
  }

  /** The client's current link is open and seated. */
  get linked(): boolean {
    return this.link !== null;
  }

  /** Accepted seqs on the newest link. */
  get currentSeqs(): readonly number[] {
    return this.seqs[this.seqs.length - 1] ?? [];
  }

  /** The server time now, in ticks: the last tick plus the phase toward the next. */
  get clockTick(): number {
    return this.tick + this.phase();
  }

  /** Starts the 60 Hz loop; the first tick is due one period from now. */
  start(): void {
    if (this.timer !== null) return;
    this.origin = this.scheduler.now();
    this.due = 1;
    this.lastDueAt = this.origin;
    this.schedule();
  }

  stop(): void {
    if (this.timer !== null) this.scheduler.clearTimeout(this.timer);
    this.timer = null;
  }

  /** A new connection; its first frame must be the hello. */
  connect(t: Transport): void {
    const link = new Link(this.links++, t, this.scheduler.now());
    this.seqs.push([]);
    this.frameSizes.push([]);
    t.onMessage((data) => this.onFrame(link, data));
    t.onClose((code) => {
      if (link.closed) return;
      link.closed = true;
      this.clientCloses.push(code);
      if (this.link === link) this.detach();
    });
  }

  // -------------------------------------------------------------------------------------------
  // Scripting

  /** Moves the player without the teleport flag: a push the client did not predict. */
  shove(dx: number, dy: number, dz: number): void {
    const p = this.player.pos;
    p.x += dx;
    p.y += dy;
    p.z += dz;
  }

  /** Moves the player and flags the next snapshot teleport. */
  teleportTo(x: number, y: number, z: number): void {
    const p = this.player;
    p.pos.x = x;
    p.pos.y = y;
    p.pos.z = z;
    p.vel.x = 0;
    p.vel.y = 0;
    p.vel.z = 0;
    this.teleport = true;
  }

  /** `actor` (a walker) hits the client's player: damage, a HIT and, if lethal, an ELIMINATION. */
  hitOwn(actor: number, damage: number): void {
    const p = this.player;
    damagePlayer(p, damage);
    const src = walkerPose(actor, this.tick, this.pose);
    const lethal = !p.alive;
    const dir = Math.atan2(-(src.x - p.pos.x), -(src.z - p.pos.z));
    this.push({ type: EventType.HIT, target: this.slot, actor, damage, dir, lethal });
    if (lethal) {
      this.push({
        type: EventType.ELIMINATION,
        target: this.slot,
        actor,
        cause: ElimCause.ATTACK,
        weapon: 0,
      });
    }
  }

  /** The client's player hits `target`. */
  hitOther(target: number, damage: number, head = false): void {
    this.push({ type: EventType.HIT, target, actor: this.slot, damage, head });
  }

  /** Queues an event for the next snapshot; fields left out are as the decoder resets them. */
  push(fields: Partial<NetEvent>): void {
    this.events.push(Object.assign(createNetEvent(), fields));
  }

  /** Changes the match and sends it. */
  sendMatch(patch: Partial<MatchInfo>): void {
    this.match = { ...this.match, ...patch };
    this.sendText({ t: 'match', match: this.match });
  }

  sendRoster(): void {
    this.sendText({ t: 'roster', roster: this.roster() });
  }

  /** Closes the client's link from this side; the seat is held for a resume. */
  close(code: number, reason = ''): void {
    if (this.link !== null) this.closeLink(this.link, code, reason);
  }

  /** Sends anything on the client's link (malformed frames). */
  sendRaw(data: string | Uint8Array<ArrayBuffer>): void {
    if (this.link !== null) this.link.t.send(data);
  }

  /**
   * Blocks the thread for `ms` (a long collection, a starved CPU): no ticks, frames wait. Then the
   * catch-up and the dropped backlog of ticker.ts, and the frames that waited.
   */
  stall(ms: number): void {
    if (this.timer !== null) this.scheduler.clearTimeout(this.timer);
    this.stalled = true;
    this.timer = this.scheduler.setTimeout(this.unstall, ms);
  }

  // -------------------------------------------------------------------------------------------
  // Ticking

  private schedule(): void {
    const delay = Math.max(0, this.origin + this.due * TICK_MS - this.scheduler.now());
    this.timer = this.scheduler.setTimeout(this.wake, delay);
  }

  private readonly wake = (): void => {
    this.lastDueAt = this.origin + this.due * TICK_MS;
    this.due++;
    this.step(this.scheduler.now());
    this.schedule();
  };

  /** The end of a stall: ticker.ts's wake, then the frames that waited. */
  private readonly unstall = (): void => {
    this.stalled = false;
    const now = this.scheduler.now();
    for (
      let ran = 0;
      ran < MAX_CATCH_UP && now + EARLY_MS >= this.origin + this.due * TICK_MS;
      ran++
    ) {
      this.lastDueAt = this.origin + this.due * TICK_MS;
      this.due++;
      this.step(now);
    }
    const due = this.origin + this.due * TICK_MS;
    if (now + EARLY_MS >= due) {
      // Still behind after the catch-up allowance: the backlog is dropped.
      const behind = Math.floor((now - due) / TICK_MS) + 1;
      this.skippedTicks += behind;
      this.due += behind;
      this.lastDueAt = this.origin + (this.due - 1) * TICK_MS;
    }
    this.schedule();
    for (const h of this.held.splice(0)) this.onFrame(h.link, h.data);
  };

  /** The fraction of a tick since the last one was due, as the ticker reports it. */
  private phase(): number {
    const p = (this.scheduler.now() - this.lastDueAt) / TICK_MS;
    if (!(p > 0)) return 0;
    return p < 1 ? p : 1 - 1e-9;
  }

  private step(now: number): void {
    this.tick = (this.tick + 1) >>> 0;
    if (this.used) {
      const c = this.link === null || this.away ? undefined : this.queue.shift();
      if (c === undefined) {
        // Missing input: the player holds still while the budget lasts, then steps idle commands,
        // away or not, linked or not.
        if (this.link !== null && !this.away) {
          this.starved = true;
          if (this.ack > 0) this.starvedTicks.push(this.tick);
        }
        if (this.hold > 0) this.hold--;
        else this.stepEmpty();
      } else {
        this.hold = Math.min(this.holdTicks, this.hold + 1);
        copyCommand(this.lastApplied, c);
        this.ack = c.seq;
        const t = DEFAULT_TUNING;
        stepPlayer(this.world, this.player, c, t, this.ev);
        stepWeapon(this.player, c, t, this.rng.seed(this.match.seed, this.slot, c.seq), this.ev);
        this.applied.push({
          at: now,
          link: (this.link as Link).id,
          tick: this.tick,
          seq: c.seq,
          viewTick: c.viewTick,
          attacks: this.ev.attackCount,
        });
      }
      this.respawn();
    }
    this.onTick?.(this.tick);
    if (this.tick % SNAPSHOT_INTERVAL_TICKS === 0) this.sendSnapshot(now);
  }

  private respawn(): void {
    if (this.player.alive) {
      this.outTicks = 0;
      return;
    }
    if (++this.outTicks < RESPAWN_TICKS) return;
    this.outTicks = 0;
    resetPlayer(this.player, 0, 0, 0, 0, DEFAULT_TUNING);
    this.teleport = true;
    this.push({ type: EventType.RESPAWN, target: this.slot });
  }

  /** room.ts `idleCommand`: no movement or buttons, facing where the player faces, the ack kept. */
  private stepEmpty(): void {
    const e = copyCommand(this.empty, this.lastApplied);
    e.seq = this.ack;
    e.moveX = 0;
    e.moveZ = 0;
    e.buttons = 0;
    e.yaw = this.player.yaw;
    e.pitch = this.player.pitch;
    e.viewTick = this.tick - 1;
    quantizeCommand(e);
    const t = DEFAULT_TUNING;
    stepPlayer(this.world, this.player, e, t, this.ev);
    stepWeapon(this.player, e, t, this.rng.seed(this.match.seed, this.slot, e.seq), this.ev);
    this.emptySteps++;
  }

  private sendSnapshot(now: number): void {
    const link = this.link;
    if (link === null) return;
    const s = this.snap;
    s.tick = this.tick;
    s.ack = this.ack;
    s.queue = this.queue.length;
    s.teleport = this.teleport;
    s.starved = this.starved;
    s.ownLength = writePlayerState(s.ownView, 0, this.player);
    let n = 0;
    for (const slot of this.walkers) {
      const pose = walkerPose(slot, this.tick, this.pose);
      const r = s.players[n++] as RemotePlayer;
      r.slot = slot;
      r.x = pose.x;
      r.y = pose.y;
      r.z = pose.z;
      r.yaw = pose.yaw;
      r.pitch = 0;
      r.crouch = false;
      r.ads = false;
      r.weapon = 0;
      r.inPlay = true;
      r.attacks = 0;
      r.reloading = false;
      r.protection = false;
    }
    s.playerCount = n;
    let e = 0;
    while (this.events.length > 0 && e < MAX_EVENTS_PER_SNAPSHOT) {
      Object.assign(s.events[e++] as NetEvent, this.events.shift());
    }
    s.eventCount = e;
    link.t.send(encodeSnapshot(this.writer, s));
    this.snapshots.push({
      at: now,
      link: link.id,
      tick: s.tick,
      ack: s.ack,
      queue: s.queue,
      starved: s.starved,
      teleport: s.teleport,
    });
    this.teleport = false;
    this.starved = false;
  }

  // -------------------------------------------------------------------------------------------
  // Incoming

  private onFrame(link: Link, data: ArrayBuffer | string): void {
    if (this.stalled) {
      this.held.push({ link, data });
      return;
    }
    if (link.closed) return;
    const now = this.scheduler.now();
    if (!link.joined) {
      if (typeof data === 'string') this.onHello(link, data);
      return;
    }
    if (link.frames.take(1, now) === 0) {
      this.dropped.frames++;
      return;
    }
    if (typeof data === 'string') this.onControl(link, data, now);
    else this.onBinary(link, data, now);
  }

  private onHello(link: Link, raw: string): void {
    let msg: HelloMessage;
    try {
      const m = parseClientMessage(raw);
      if (m.t !== 'hello') throw new CodecError('shape', 'not a hello');
      msg = m;
    } catch (err) {
      if (!(err instanceof CodecError)) throw err;
      this.closeLink(link, CloseCode.BAD_HELLO, 'bad hello');
      return;
    }
    this.hellos.push(msg);
    if (msg.protocol !== PROTOCOL_VERSION) {
      this.closeLink(link, CloseCode.VERSION_MISMATCH, 'version');
      return;
    }
    if (this.refuse !== 0) {
      const code = this.refuse;
      this.refuse = 0;
      this.closeLink(link, code, 'refused');
      return;
    }
    if (msg.join.kind === 'room' && msg.join.code !== this.room) {
      this.closeLink(link, CloseCode.ROOM_NOT_FOUND, 'no room');
      return;
    }
    const resumed = this.used && msg.resume !== null && msg.resume === this.token;
    if (this.used && !resumed) {
      this.closeLink(link, CloseCode.ROOM_FULL, 'full');
      return;
    }
    if (resumed) {
      if (this.link !== null) this.closeLink(this.link, CloseCode.TAKEOVER, 'takeover');
    } else {
      this.used = true;
      this.name = msg.name;
      resetPlayer(this.player, 0, 0, 0, 0, DEFAULT_TUNING);
      this.outTicks = 0;
      // Only a fresh join refills the budget: a resume or an away toggle can't reset it.
      this.hold = this.holdTicks;
    }
    this.away = false;
    this.queue.length = 0;
    this.events.length = 0;
    this.lastSeq = 0;
    this.ack = 0;
    this.teleport = true;
    this.starved = false;
    this.token = `resume-${String(++this.tokens).padStart(4, '0')}-abcdefgh`;
    link.joined = true;
    this.link = link;
    this.welcomes++;
    this.sendText({
      t: 'welcome',
      protocol: PROTOCOL_VERSION,
      id: this.slot,
      room: this.room,
      private: false,
      tick: this.tick,
      match: this.match,
      roster: this.roster(),
      tuning: DEFAULT_TUNING,
      resume: this.token,
    });
  }

  private onControl(link: Link, raw: string, now: number): void {
    let t: string;
    try {
      t = parseClientMessage(raw).t;
    } catch (err) {
      if (!(err instanceof CodecError)) throw err;
      this.closeLink(link, CloseCode.PROTOCOL_ERROR, 'bad message');
      return;
    }
    if (t === 'hello') {
      this.closeLink(link, CloseCode.PROTOCOL_ERROR, 'second hello');
      return;
    }
    if (link.controls.take(1, now) === 0) {
      this.dropped.controls++;
      return;
    }
    this.controls.push(t);
    if (link !== this.link) return;
    if (t === 'away' && !this.away) {
      this.away = true;
      this.queue.length = 0;
      this.starved = false;
    } else if (t === 'back') {
      this.away = false;
    } else if (t === 'leave') {
      this.closeLink(link, CloseCode.NORMAL, 'left');
      this.used = false;
      this.token = '';
    }
  }

  private onBinary(link: Link, data: ArrayBuffer, now: number): void {
    let type: number;
    try {
      type = decodeClientFrame(data, this.frame);
    } catch (err) {
      if (!(err instanceof CodecError)) throw err;
      const code = err.code === 'length' ? CloseCode.MESSAGE_TOO_BIG : CloseCode.PROTOCOL_ERROR;
      this.closeLink(link, code, 'bad frame');
      return;
    }
    if (type === MsgType.PING) {
      if (this.mutePongs) return;
      if (link.pings.take(1, now) === 0) {
        this.dropped.pings++;
        return;
      }
      this.pongs++;
      link.t.send(encodePong(this.writer, this.frame.clientTime, this.tick, this.phase()));
      return;
    }
    const cmds = this.frame.commands;
    const count = this.frame.commandCount;
    (this.frameSizes[link.id] as number[]).push(count);
    let first = 0;
    while (first < count && (((cmds[first] as WireCommand).seq - link.lastSeq) | 0) <= 0) first++;
    const fresh = count - first;
    if (fresh <= 0) return;
    link.lastSeq = (cmds[count - 1] as WireCommand).seq;
    const granted = link.commands.take(fresh, now);
    if (granted < fresh) this.dropped.commands += fresh - granted;
    // Keep the newest.
    for (let i = count - granted; i < count; i++) this.enqueue(link, cmds[i] as WireCommand);
  }

  private enqueue(link: Link, c: WireCommand): void {
    if (link !== this.link || this.away) return;
    const seq = c.seq >>> 0;
    if (seq <= this.lastSeq) return;
    this.lastSeq = seq;
    (this.seqs[link.id] as number[]).push(seq);
    if (this.queue.length === QUEUE_LENGTH) {
      this.queue.shift();
      this.overflowed++;
    }
    const dst = copyCommand(createCommand(), c);
    dst.seq = seq;
    dst.buttons &= 0xff;
    this.queue.push(dst);
  }

  // -------------------------------------------------------------------------------------------
  // Outgoing

  private sendText(msg: ServerMessage): void {
    if (this.link !== null) this.link.t.send(encodeServerMessage(msg));
  }

  private roster(): RosterEntry[] {
    const list: RosterEntry[] = [];
    const entry = (id: number, name: string, bot: boolean, away: boolean): RosterEntry => ({
      id,
      name,
      team: null,
      bot,
      away,
      eliminations: 0,
      timesEliminated: 0,
    });
    if (this.used) list.push(entry(this.slot, this.name || 'Player', false, this.away));
    for (const slot of this.walkers) list.push(entry(slot, `Walker ${slot}`, true, false));
    return list.sort((a, b) => a.id - b.id);
  }

  private closeLink(link: Link, code: number, reason: string): void {
    if (link.closed) return;
    link.closed = true;
    link.t.onMessage(null);
    link.t.onClose(null);
    link.t.close(code, reason);
    if (this.link === link) this.detach();
  }

  /** The link is gone: the seat is held (for a resume) and its queue and events dropped. */
  private detach(): void {
    this.link = null;
    this.queue.length = 0;
    this.events.length = 0;
    this.starved = false;
  }
}
