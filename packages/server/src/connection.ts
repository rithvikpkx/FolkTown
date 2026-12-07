/**
 * One client socket, from the upgrade to the close.
 *
 * Before the hello: the first frame must be a `hello` text frame, within 5 s (else 4000). Its
 * protocol and build must match (4002), its world hash must match the server's, in full or as
 * a prefix of 8 or more digits (4003), and its name must pass `checkName` (4000). Then
 * `Lobby.join` seats it, or says why not.
 *
 * After the hello, binary frames are commands and pings and text frames are `away`, `back` and
 * `leave`. Token buckets drop what is over the rate limits:
 * - every frame: 120 a second, bursts of 30, checked before decoding;
 * - new commands: one per tick, bursts of `COMMAND_BURST` (30). Seqs that aren't `seqAfter` the
 *   last one passed on are dropped first, free; of the new ones, the newest are kept;
 * - pings: 2 a second, bursts of 8; answered here with a pong;
 * - `away` and `back`: 2 a second, bursts of 10 (`leave` is never dropped).
 * More than 30 dropped items in each of 5 seconds running is a flood: 4007. A burst after a
 * network stall falls in one second or two, so it is only trimmed. `/metrics` counts the drops
 * by limit (`traffic.drops`), and as `afterGap` those within `DROP_GAP_MS` of a frame that ended
 * a silence of `DROP_GAP_MS` or more, as the backlog a stall held up does.
 *
 * A malformed frame closes with 1002, an oversize binary frame with 1009. The socket is cut
 * without a close frame when it misses two keepalive pings, or stops reading (more than
 * `LINK_MAX_BUFFERED_BYTES` queued); the client then resumes with its token.
 */
import {
  CloseCode,
  COMMAND_BURST,
  COMMANDS_PER_TICK,
  CONTROL_BURST,
  CONTROL_PER_SECOND,
  CodecError,
  checkName,
  createClientFrame,
  createCommandBatch,
  decodeClientFrame,
  encodePong,
  encodeServerMessage,
  HELLO_TIMEOUT_MS,
  type HelloMessage,
  MsgType,
  PING_BURST,
  PINGS_PER_SECOND,
  PITCH_LIMIT,
  parseClientMessage,
  type ServerMessage,
  seqAfter,
  type WireCommand,
  Writer,
} from '@folktown/shared/net';
import { Btn, TICK_RATE } from '@folktown/sim/saltline';
import { type ClientLink, LINK_MAX_BUFFERED_BYTES } from './contracts.ts';
import type { Logger } from './log.ts';
import type { DropKind, Metrics } from './metrics.ts';
import type { Lobby, Session } from './rooms.ts';
import type { TickerClock } from './ticker.ts';

/** Frames after the hello: twice what a well-behaved client sends at most. */
export const FRAMES_PER_SECOND = 120;
export const FRAME_BURST = 30;
/** More dropped items than this in one second makes it a flooding second… */
export const FLOOD_DROPS_PER_SECOND = 30;
/** …and this many flooding seconds in a row close the socket with 4007. */
export const FLOOD_SECONDS = 5;
/**
 * Drops within this long of a frame that ended a silence of this long or more count as
 * `afterGap`: a backlog a network stall held up arrives like that (the frame bucket is full by
 * then, at 120 a second).
 */
export const DROP_GAP_MS = 250;
/** A socket the server closed is cut if the close handshake hasn't finished after this long. */
export const CLOSE_GRACE_MS = 3000;
/** Keepalive pings a socket may leave unanswered; at the next keepalive it is cut. */
export const MAX_MISSED_PONGS = 2;

const WINDOW_MS = 1000;
const OPEN = 1;
const TWO_PI = Math.PI * 2;
const MAX_U32 = 0xffff_ffff;
const MAX_VIEW_TICK_EXCLUSIVE = 0x1_0000_0000;

/** Defined `Btn` bitmask accepted in `WireCommand.buttons` (`V-NET-022`). */
export const KNOWN_BUTTONS_MASK: number =
  Btn.JUMP | Btn.CROUCH | Btn.SPRINT | Btn.ADS | Btn.ATTACK | Btn.RELOAD | Btn.SLOT1 | Btn.SLOT2;

/**
 * Validates and clamps `cmd` in place (`V-NET-022`):
 * - `moveX`, `moveZ`: finite within `[-1, 1]` (non-finite -> `0`, oversized -> clamped);
 * - `yaw`: finite within `[-π, π]` (non-finite -> `0`, outside -> wrapped to `[-π, π)`);
 * - `pitch`: finite within `[-PITCH_LIMIT, PITCH_LIMIT]` (`±1.5 rad`; non-finite -> `0`);
 * - `buttons`: integer within `KNOWN_BUTTONS_MASK` (unknown bits stripped);
 * - `seq`, `viewTick`: finite unsigned 32-bit tick ranges.
 * Returns `true` when `cmd` was already valid, or `false` when any field was out of range.
 */
export function sanitizeCommand(cmd: WireCommand): boolean {
  let valid = true;

  if (!Number.isInteger(cmd.seq) || cmd.seq < 0 || cmd.seq > MAX_U32) {
    cmd.seq = Number.isFinite(cmd.seq) ? cmd.seq >>> 0 : 0;
    valid = false;
  }

  if (!Number.isFinite(cmd.moveX)) {
    cmd.moveX = 0;
    valid = false;
  } else if (cmd.moveX < -1 || cmd.moveX > 1) {
    cmd.moveX = Math.min(1, Math.max(-1, cmd.moveX));
    valid = false;
  }

  if (!Number.isFinite(cmd.moveZ)) {
    cmd.moveZ = 0;
    valid = false;
  } else if (cmd.moveZ < -1 || cmd.moveZ > 1) {
    cmd.moveZ = Math.min(1, Math.max(-1, cmd.moveZ));
    valid = false;
  }

  if (!Number.isFinite(cmd.yaw)) {
    cmd.yaw = 0;
    valid = false;
  } else if (cmd.yaw < -Math.PI || cmd.yaw > Math.PI) {
    cmd.yaw = cmd.yaw - TWO_PI * Math.floor((cmd.yaw + Math.PI) / TWO_PI);
    valid = false;
  }

  if (!Number.isFinite(cmd.pitch)) {
    cmd.pitch = 0;
    valid = false;
  } else if (cmd.pitch < -PITCH_LIMIT || cmd.pitch > PITCH_LIMIT) {
    cmd.pitch = Math.min(PITCH_LIMIT, Math.max(-PITCH_LIMIT, cmd.pitch));
    valid = false;
  }

  if (!Number.isInteger(cmd.buttons) || (cmd.buttons & ~KNOWN_BUTTONS_MASK) !== 0) {
    cmd.buttons = Number.isFinite(cmd.buttons) ? (cmd.buttons | 0) & KNOWN_BUTTONS_MASK : 0;
    valid = false;
  }

  if (
    !Number.isFinite(cmd.viewTick) ||
    cmd.viewTick < 0 ||
    cmd.viewTick >= MAX_VIEW_TICK_EXCLUSIVE
  ) {
    cmd.viewTick = Number.isFinite(cmd.viewTick) ? Math.min(MAX_U32, Math.max(0, cmd.viewTick)) : 0;
    valid = false;
  }

  return valid;
}

function looksLikeForgedCommandJson(raw: string): boolean {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return false;
    const o = parsed as Record<string, unknown>;
    return (
      o.t === 'cmd' ||
      o.t === 'command' ||
      o.t === 'commands' ||
      Object.hasOwn(o, 'moveX') ||
      Object.hasOwn(o, 'moveZ') ||
      Object.hasOwn(o, 'buttons') ||
      Object.hasOwn(o, 'yaw') ||
      Object.hasOwn(o, 'pitch')
    );
  } catch {
    return false;
  }
}

/** What `ws` delivers for a message (`Buffer[]` only with `binaryType = 'fragments'`). */
export type RawFrame = Buffer | ArrayBuffer | Buffer[];

/** The parts of a `ws` WebSocket a connection uses. */
export interface WireSocket {
  readonly readyState: number;
  readonly bufferedAmount: number;
  send(data: Buffer | string): void;
  close(code: number, reason: string): void;
  terminate(): void;
  ping(): void;
}

export interface ConnectionOptions {
  /** Unique per connection, for logs. */
  id: number;
  /** The client's address after trusted-proxy resolution. */
  address: string;
  lobby: Lobby;
  metrics: Metrics;
  log: Logger;
  clock: TickerClock;
  /** The loaded collision world's hash, 64 lowercase hex digits. */
  worldHash: string;
  /** Build ids a hello may carry; empty accepts any build. */
  clientBuilds: readonly string[];
  /** The fraction of a tick since the last step, for pongs. */
  phase: () => number;
  /** Default `HELLO_TIMEOUT_MS`. */
  helloTimeoutMs?: number;
  /** Called once, after the socket has closed. */
  onClosed?: (connection: Connection) => void;
}

/** Whether a hello's world hash (8–64 hex digits) names the server's world. */
export function worldMatches(helloWorld: string, serverWorld: string): boolean {
  return helloWorld.length >= 8 && serverWorld.startsWith(helloWorld);
}

/** `ws` error codes for frames it refused, and the close code it sends for each. */
const WS_ERROR_CLOSE: Readonly<Record<string, number>> = {
  WS_ERR_UNSUPPORTED_MESSAGE_LENGTH: CloseCode.MESSAGE_TOO_BIG,
  WS_ERR_INVALID_UTF8: 1007,
};

function errorText(err: unknown): string {
  return err instanceof Error ? (err.stack ?? err.message) : String(err);
}

function toBuffer(data: RawFrame): Buffer {
  if (Buffer.isBuffer(data)) return data;
  if (Array.isArray(data)) return Buffer.concat(data);
  return Buffer.from(data);
}

/** A token bucket on an injected clock. */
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

type State = 'hello' | 'joined' | 'closed';

export class Connection implements ClientLink {
  readonly id: number;
  readonly address: string;
  private readonly socket: WireSocket;
  private readonly lobby: Lobby;
  private readonly metrics: Metrics;
  private readonly log: Logger;
  private readonly clock: TickerClock;
  private readonly worldHash: string;
  private readonly clientBuilds: readonly string[];
  private readonly phase: () => number;
  private readonly onClosed: (connection: Connection) => void;

  private state: State = 'hello';
  private finished = false;
  private session: Session | null = null;
  private helloTimer: unknown = null;
  private closeTimer: unknown = null;
  private missedPongs = 0;

  private readonly frames: Bucket;
  private readonly commandTokens: Bucket;
  private readonly pingTokens: Bucket;
  private readonly controlTokens: Bucket;
  private windowStart: number;
  private windowDrops = 0;
  private floodSeconds = 0;
  /**
   * When the last frame came (the socket's start until one does), and when the last frame that
   * ended a silence of `DROP_GAP_MS` or more came.
   */
  private lastFrameAt: number;
  private gapEndedAt = Number.NEGATIVE_INFINITY;

  /** The last command seq passed on; seqs restart at 1 on every socket. */
  private lastSeq = 0;
  private readonly frame = createClientFrame();
  private readonly batch: WireCommand[] = createCommandBatch();
  private readonly writer = new Writer(128);

  constructor(socket: WireSocket, options: ConnectionOptions) {
    this.socket = socket;
    this.id = options.id;
    this.address = options.address;
    this.lobby = options.lobby;
    this.metrics = options.metrics;
    this.log = options.log;
    this.clock = options.clock;
    this.worldHash = options.worldHash;
    this.clientBuilds = options.clientBuilds;
    this.phase = options.phase;
    this.onClosed = options.onClosed ?? (() => {});
    const now = this.clock.now();
    this.frames = new Bucket(FRAME_BURST, FRAMES_PER_SECOND, now);
    this.commandTokens = new Bucket(COMMAND_BURST, COMMANDS_PER_TICK * TICK_RATE, now);
    this.pingTokens = new Bucket(PING_BURST, PINGS_PER_SECOND, now);
    this.controlTokens = new Bucket(CONTROL_BURST, CONTROL_PER_SECOND, now);
    this.windowStart = now;
    this.lastFrameAt = now;
    this.helloTimer = this.clock.setTimeout(() => {
      this.helloTimer = null;
      if (this.state === 'hello') this.refuse(CloseCode.BAD_HELLO, 'no hello', 'hello-timeout');
    }, options.helloTimeoutMs ?? HELLO_TIMEOUT_MS);
  }

  // -------------------------------------------------------------------------------------------
  // ClientLink

  get open(): boolean {
    return this.state !== 'closed' && this.socket.readyState === OPEN;
  }

  get bufferedAmount(): number {
    return this.socket.bufferedAmount;
  }

  sendBinary(bytes: Uint8Array): void {
    if (!this.open || this.stalled()) return;
    const copy = Buffer.from(bytes);
    this.socket.send(copy);
    this.metrics.sent(copy.byteLength);
  }

  sendJson(message: ServerMessage): void {
    this.sendText(encodeServerMessage(message));
  }

  sendText(text: string): void {
    if (!this.open || this.stalled()) return;
    this.socket.send(text);
    this.metrics.sent(Buffer.byteLength(text));
  }

  close(code: number, reason = ''): void {
    if (this.state === 'closed') return;
    this.state = 'closed';
    this.clearHelloTimer();
    this.metrics.closedWith(code);
    this.log.info(`#${this.id} ${this.address} closed: ${code} ${reason}`);
    this.endSession();
    if (this.finished) return;
    try {
      this.socket.close(code, reason);
    } catch {
      this.socket.terminate();
      return;
    }
    this.closeTimer = this.clock.setTimeout(() => {
      this.closeTimer = null;
      if (!this.finished) this.socket.terminate();
    }, CLOSE_GRACE_MS);
  }

  // -------------------------------------------------------------------------------------------
  // Socket events (wired by server.ts)

  /** Whether the connection is still waiting for its hello. */
  get awaitingHello(): boolean {
    return this.state === 'hello';
  }

  /** The seat, once the hello was accepted, until the connection ends. */
  get currentSession(): Session | null {
    return this.session;
  }

  onMessage(data: RawFrame, isBinary: boolean): void {
    if (this.state === 'closed') return;
    const buf = toBuffer(data);
    this.metrics.received(buf.byteLength);
    this.missedPongs = 0;
    try {
      if (this.state === 'hello') this.onHello(buf, isBinary);
      else this.onFrame(buf, isBinary, this.clock.now());
    } catch (err) {
      this.log.error(`#${this.id}: message handling failed: ${errorText(err)}`);
      this.close(CloseCode.INTERNAL_ERROR, 'server error');
    }
  }

  onPong(): void {
    this.missedPongs = 0;
  }

  /** `ws` refused a frame and is closing the socket itself. */
  onError(err: Error & { code?: string }): void {
    if (this.state === 'closed') return;
    this.state = 'closed';
    this.clearHelloTimer();
    const code = WS_ERROR_CLOSE[err.code ?? ''] ?? CloseCode.PROTOCOL_ERROR;
    this.metrics.closedWith(code);
    this.log.info(`#${this.id} ${this.address} closed: ${code} ${err.message}`);
    this.endSession();
  }

  /**
   * The socket has closed, from either side. `code` is the client's close code when it closed
   * first (1005 when it sent none, 1006 when the connection dropped); its reason isn't logged.
   */
  onSocketClose(code = 1006): void {
    if (this.finished) return;
    this.finished = true;
    if (this.state !== 'closed') this.log.info(`#${this.id} ${this.address} left: ${code}`);
    this.state = 'closed';
    this.clearHelloTimer();
    if (this.closeTimer !== null) {
      this.clock.clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    this.endSession();
    this.onClosed(this);
  }

  /** Called every keepalive interval: pings, or cuts a socket that missed too many pings. */
  heartbeat(): void {
    if (this.state === 'closed') return;
    if (this.missedPongs >= MAX_MISSED_PONGS) {
      this.cut('keepalive');
      return;
    }
    this.missedPongs++;
    try {
      this.socket.ping();
    } catch {
      // The socket is closing; its close event follows.
    }
  }

  // -------------------------------------------------------------------------------------------

  private onHello(data: Buffer, isBinary: boolean): void {
    const hello = this.parseHello(data, isBinary);
    if (hello === null) return;
    if (this.clientBuilds.length > 0 && !this.clientBuilds.includes(hello.build)) {
      this.refuse(CloseCode.VERSION_MISMATCH, 'build mismatch', 'build');
      return;
    }
    if (!worldMatches(hello.world, this.worldHash)) {
      this.refuse(CloseCode.WORLD_MISMATCH, 'world mismatch', 'world');
      return;
    }
    const name = checkName(hello.name);
    if (!name.ok) {
      this.refuse(CloseCode.BAD_HELLO, `name ${name.problem}`, 'name');
      return;
    }
    const result = this.lobby.join(this, {
      join: hello.join,
      resume: hello.resume,
      name: name.name,
    });
    if (!result.ok) {
      this.refuse(result.code, result.reason, result.metric);
      return;
    }
    if (this.state === 'closed') {
      // Closed while being seated (a room bug): give the seat back.
      result.session.dropped();
      return;
    }
    this.session = result.session;
    this.state = 'joined';
    this.clearHelloTimer();
    this.log.info(
      `#${this.id} ${this.address} seated in ${result.session.room.code} slot ` +
        `${result.session.slot} (build ${hello.build}${hello.resume === null ? '' : ', resumed'})`,
    );
  }

  /** The hello in the first frame, or null after refusing the socket. */
  private parseHello(data: Buffer, isBinary: boolean): HelloMessage | null {
    if (isBinary) {
      this.refuse(CloseCode.BAD_HELLO, 'expected hello', 'bad-hello');
      return null;
    }
    try {
      const message = parseClientMessage(data.toString('utf8'));
      if (message.t === 'hello') return message;
      this.refuse(CloseCode.BAD_HELLO, 'expected hello', 'bad-hello');
    } catch (err) {
      if (!(err instanceof CodecError)) throw err;
      if (err.code === 'version') {
        this.refuse(CloseCode.VERSION_MISMATCH, 'protocol mismatch', 'protocol');
      } else {
        this.refuse(CloseCode.BAD_HELLO, 'bad hello', 'bad-hello');
      }
    }
    return null;
  }

  private onFrame(data: Buffer, isBinary: boolean, now: number): void {
    if (now - this.lastFrameAt >= DROP_GAP_MS) this.gapEndedAt = now;
    this.lastFrameAt = now;
    this.rollWindow(now);
    if (this.frames.take(1, now) === 0) {
      this.drop(1, 'frames', now);
      return;
    }
    if (isBinary) this.onBinary(data, now);
    else this.onText(data, now);
  }

  private onBinary(data: Buffer, now: number): void {
    const session = this.session;
    if (session === null) return;
    let type: number;
    try {
      type = decodeClientFrame(data, this.frame);
    } catch (err) {
      if (!(err instanceof CodecError)) throw err;
      if (data.byteLength > 0 && data[0] === MsgType.CMD) {
        this.metrics.invalidCommand();
      }
      if (err.code === 'length') this.close(CloseCode.MESSAGE_TOO_BIG, 'frame too big');
      else this.close(CloseCode.PROTOCOL_ERROR, 'bad frame');
      return;
    }
    if (type === MsgType.PING) {
      if (this.pingTokens.take(1, now) === 0) {
        this.drop(1, 'pings', now);
        return;
      }
      this.sendBinary(
        encodePong(this.writer, this.frame.clientTime, session.room.tick, this.phase()),
      );
      return;
    }
    const cmds = this.frame.commands;
    const count = this.frame.commandCount;
    let first = 0;
    while (first < count && !seqAfter((cmds[first] as WireCommand).seq, this.lastSeq)) first++;
    const fresh = count - first;
    if (fresh <= 0) return;
    this.lastSeq = (cmds[count - 1] as WireCommand).seq;
    const granted = this.commandTokens.take(fresh, now);
    if (granted < fresh) this.drop(fresh - granted, 'commands', now);
    if (granted <= 0) return;
    // Keep the newest commands and clamp any out-of-range fields (`V-NET-022`).
    const start = count - granted;
    let invalid = 0;
    for (let i = 0; i < granted; i++) {
      const cmd = cmds[start + i] as WireCommand;
      if (!sanitizeCommand(cmd)) invalid++;
      if (start !== 0) this.batch[i] = cmd;
    }
    if (invalid > 0) this.metrics.invalidCommand(invalid);
    session.commands(start === 0 ? cmds : this.batch, granted);
  }

  private onText(data: Buffer, now: number): void {
    const session = this.session;
    if (session === null) return;
    const raw = data.toString('utf8');
    let t: string;
    try {
      t = parseClientMessage(raw).t;
    } catch (err) {
      if (!(err instanceof CodecError)) throw err;
      if (looksLikeForgedCommandJson(raw)) {
        this.metrics.invalidCommand();
      }
      this.close(CloseCode.PROTOCOL_ERROR, 'bad message');
      return;
    }
    if (t === 'hello') {
      this.close(CloseCode.PROTOCOL_ERROR, 'second hello');
      return;
    }
    if (t === 'leave') {
      session.leave();
      this.close(CloseCode.NORMAL, 'left');
      return;
    }
    if (this.controlTokens.take(1, now) === 0) {
      this.drop(1, 'control', now);
      return;
    }
    if (t === 'away') session.away();
    else session.back();
  }

  /** Closes a socket whose hello was refused. */
  private refuse(code: number, reason: string, metric: string): void {
    this.metrics.reject(metric);
    this.close(code, reason);
  }

  /** Cuts the socket without a close frame: it is dead or has stopped reading. */
  private cut(reason: string): void {
    if (this.state !== 'closed') {
      this.state = 'closed';
      this.clearHelloTimer();
      this.metrics.closedWith(reason);
      this.log.info(`#${this.id} ${this.address} cut: ${reason}`);
      this.endSession();
    }
    if (!this.finished) this.socket.terminate();
  }

  /** True (and the socket cut) when the client has stopped reading. */
  private stalled(): boolean {
    if (this.socket.bufferedAmount <= LINK_MAX_BUFFERED_BYTES) return false;
    this.cut('backpressure');
    return true;
  }

  private drop(items: number, kind: DropKind, now: number): void {
    this.metrics.drop(items, kind, now - this.gapEndedAt < DROP_GAP_MS);
    this.windowDrops += items;
    if (this.windowDrops > FLOOD_DROPS_PER_SECOND && this.floodSeconds + 1 >= FLOOD_SECONDS) {
      this.close(CloseCode.RATE_LIMIT, 'rate limit');
    }
  }

  /** Starts a new one-second drop window when the current one is over. */
  private rollWindow(now: number): void {
    const elapsed = now - this.windowStart;
    if (elapsed < WINDOW_MS) return;
    const flooded = elapsed < 2 * WINDOW_MS && this.windowDrops > FLOOD_DROPS_PER_SECOND;
    this.floodSeconds = flooded ? this.floodSeconds + 1 : 0;
    this.windowStart = now;
    this.windowDrops = 0;
  }

  private endSession(): void {
    const session = this.session;
    if (session === null) return;
    this.session = null;
    session.dropped();
  }

  private clearHelloTimer(): void {
    if (this.helloTimer === null) return;
    this.clock.clearTimeout(this.helloTimer);
    this.helloTimer = null;
  }
}
