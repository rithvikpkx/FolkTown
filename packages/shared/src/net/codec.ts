/**
 * The binary codec: commands, pings, pongs and snapshots.
 *
 * Encoders write into a `Writer` (one per connection) and return a view of its buffer; decoders
 * fill caller-owned out-objects (`create*()`). Neither allocates in steady state, except that a
 * decoder wraps a non-`DataView` input in one `DataView`; pass a `DataView` to avoid even that.
 * Decoders throw `CodecError` for any malformed input and nothing else.
 *
 * Every multi-byte field is little-endian. Byte 0 of every frame is its `MsgType`.
 *
 * Command message, client → server, 6 + 12n bytes for n = 1..8 commands:
 *
 *    0  u8   MsgType.CMD
 *    1  u8   n
 *    2  u32  seq of the first command; command i has seq (first + i) mod 2^32
 *    then n times, 12 B each:
 *    0  i8   moveX × 127, −127..127 (−128 is rejected)
 *    1  i8   moveZ × 127
 *    2  u16  yaw in 65,536 steps per turn, decoded to [−π, π)
 *    4  i16  pitch × 16384, −24576..24576 = ±1.5 rad (anything beyond is rejected)
 *    6  u8   buttons (`Btn` bits)
 *    7  u32  viewTick, whole ticks (mod 2^32)
 *   11  u8   viewTick, fraction in 256ths
 *
 * viewTick is the server time, in ticks, at which the client was drawing the other players
 * (fractional: interpolation sits between snapshots). A 256th of a tick is 0.07 ms, under 1 mm of
 * movement, so lag compensation can reproduce the drawn positions from it.
 *
 * Clients number commands from seq 1 on each socket (a snapshot's ack of 0 means "none yet") and
 * produce one per tick. A message carries the commands produced since the previous message, each
 * once (several when the client steps more than one tick in a frame). The server ignores seqs
 * that aren't `seqAfter` the last one it accepted. Prediction must run on `quantizeCommand`'s
 * output, which is bit-identical to what the server decodes.
 *
 * Ping, client → server, 9 B: [u8 MsgType.PING][f64 clientTime].
 * Pong, server → client, 14 B: [u8 MsgType.PONG][f64 clientTime, echoed][u32 tick][u8 phase].
 * tick is the last tick the server stepped and phase the fraction of a tick that had passed
 * since then, in 256ths, so the server clock at the reply was (tick + phase) ticks.
 *
 * Snapshot, server → client, at most 861 B; about 375 B with 16 players, the sim's 144 B own
 * state and a few events:
 *
 *    0  u8   MsgType.SNAP
 *    1  u32  server tick
 *    5  u32  ack: seq of the last command applied for this client (0 = none)
 *    9  u8   input queue depth: this client's commands waiting on the server (saturates)
 *   10  u8   flags: 1 TELEPORT (respawn: snap instead of blending), 2 INPUT_STARVED (a tick
 *            since the last snapshot had no command from this client); other bits are rejected
 *   11  u8   ownLength, 0..255; 0 = no own state
 *   12  ...  own state: ownLength opaque bytes, laid out by the sim (`writePlayerState`)
 *       u8   playerCount, 0..16, then playerCount × 13 B with slots strictly increasing (the
 *            recipient's own slot is left out: the own state covers it):
 *            0  u8   slot, 0..15
 *            1  i24  x at 1/256 m (±32,768 m)
 *            4  i24  z at 1/256 m
 *            7  i16  y at 1/256 m (±128 m)
 *            9  u16  yaw, as in commands
 *           11  i8   pitch, 127 steps per 1.5 rad (−128 is rejected)
 *           12  u8   state: 1 crouch, 2 ads, 4 sidearm out, 8 in play, bits 4–5 attacks since
 *                    the last snapshot (0..3, saturating), 64 reloading, 128 spawn protection
 *       u8   eventCount, 0..64, then events: [u8 type][u8 target slot] and by type:
 *            HIT, 6 B: [u8 actor][u8 damage][i8 dir][u8 flags: 1 head, 2 lethal]
 *            ELIMINATION, 6 B: [u8 actor][u8 cause][u8 weapon][u8 flags: 1 head]
 *            RESPAWN, PROTECTION_END, 2 B: nothing more
 *            ARENA_EDGE, 4 B: [u16 ticks left before an arena-edge elimination; 0 = back inside]
 *
 * Coordinates are the shared world frame: metres, x east, z south, y up, around the hifi campus
 * map's origin near the Bell Tower, with y = 0 at the Bell Tower plaza. The campus terrain spans
 * x −1520..490 and z −980..511 with heights −9..26 m, and every arena (radius 110 m) lies
 * inside it, so the ranges above leave a wide margin. Encoders clamp anything beyond them.
 */
import {
  CodecError,
  MAX_CLIENT_BINARY_BYTES,
  MAX_COMMANDS_PER_MESSAGE,
  MAX_EVENTS_PER_SNAPSHOT,
  MAX_OWN_STATE_BYTES,
  MAX_PLAYERS,
  MAX_SNAPSHOT_BYTES,
  MsgType,
  NO_SLOT,
  NO_WEAPON,
} from './protocol.ts';

// ---------------------------------------------------------------------------------------------
// Layout constants

export const COMMAND_HEADER_BYTES = 6;
export const COMMAND_BYTES = 12;
export const PING_BYTES = 9;
export const PONG_BYTES = 14;
export const SNAPSHOT_HEADER_BYTES = 11;
export const REMOTE_PLAYER_BYTES = 13;

/** Snapshot event types. */
export const EventType = {
  /**
   * An attack hit a player: the attacker's hit marker and the target's damage indicator in one.
   * The server sends it to both.
   */
  HIT: 1,
  /** A player was eliminated: the event feed. */
  ELIMINATION: 2,
  /** A player came back into play at a new position: don't interpolate across the jump. */
  RESPAWN: 3,
  /** A player's spawn protection ended. */
  PROTECTION_END: 4,
  /** A player's arena-edge countdown changed. */
  ARENA_EDGE: 5,
} as const;
export type EventType = (typeof EventType)[keyof typeof EventType];

/** Why a player was eliminated. */
export const ElimCause = {
  ATTACK: 0,
  /** A fall, or other damage from the world. */
  FALL: 1,
  /** Stayed outside the arena too long. */
  ARENA_EDGE: 2,
  OTHER: 3,
} as const;
export type ElimCause = (typeof ElimCause)[keyof typeof ElimCause];

/** Command and remote-player pitch limit, radians. */
export const PITCH_LIMIT = 1.5;
/** Snapshot x and z cover [−MAX_XZ, MAX_XZ) metres; y covers [−MAX_Y, MAX_Y). */
export const MAX_XZ = 32_768;
export const MAX_Y = 128;

const SNAP_TELEPORT = 1;
const SNAP_STARVED = 2;
const SNAP_FLAGS = SNAP_TELEPORT | SNAP_STARVED;

const ST_CROUCH = 1;
const ST_ADS = 2;
const ST_SIDEARM = 4;
const ST_IN_PLAY = 8;
const ST_ATTACKS_SHIFT = 4;
const ST_RELOADING = 64;
const ST_PROTECTION = 128;

const EV_HEAD = 1;
const EV_LETHAL = 2;

const MIN_WRITER_BYTES = MAX_CLIENT_BINARY_BYTES;
const MAX_WRITER_BYTES = 65_536;

/** Encoded size of an event of `type`, or 0 for an unknown type. */
export function eventBytes(type: number): number {
  switch (type) {
    case EventType.HIT:
    case EventType.ELIMINATION:
      return 6;
    case EventType.RESPAWN:
    case EventType.PROTECTION_END:
      return 2;
    case EventType.ARENA_EDGE:
      return 4;
    default:
      return 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Quantisation. Every value the decoder produces is computed exactly as here, so quantising on
// the client and decoding on the server give the same doubles (never −0).

const MOVE_STEPS = 127;
const YAW_TO_STEPS = 32_768 / Math.PI;
const YAW_STEP = Math.PI / 32_768;
const PITCH_STEPS = 16_384;
const PITCH_MAX_STEPS = 24_576;
const REMOTE_PITCH_TO_STEPS = 127 / PITCH_LIMIT;
const REMOTE_PITCH_STEP = PITCH_LIMIT / 127;
const DIR_TO_STEPS = 128 / Math.PI;
const DIR_STEP = Math.PI / 128;
const POS_STEPS = 256;
const VIEW_STEPS = 256;

/** −127..127. NaN becomes 0. */
function moveSteps(v: number): number {
  return Math.round(Math.min(Math.max(v, -1), 1) * MOVE_STEPS) | 0;
}

/** −32768..32767, wrapping whole turns. Non-finite becomes 0. */
function yawSteps(yaw: number): number {
  return (Math.round(yaw * YAW_TO_STEPS) << 16) >> 16;
}

/** −24576..24576. NaN becomes 0. */
function pitchSteps(pitch: number): number {
  return Math.round(clampPitch(pitch) * PITCH_STEPS) | 0;
}

/** −127..127. NaN becomes 0. */
function remotePitchSteps(pitch: number): number {
  return Math.round(clampPitch(pitch) * REMOTE_PITCH_TO_STEPS) | 0;
}

/** Clamped to ±PITCH_LIMIT. NaN stays NaN, which the callers turn into 0. */
function clampPitch(pitch: number): number {
  return Math.min(Math.max(pitch, -PITCH_LIMIT), PITCH_LIMIT);
}

/** −128..127, wrapping whole turns. Non-finite becomes 0. */
function dirSteps(dir: number): number {
  return (Math.round(dir * DIR_TO_STEPS) << 24) >> 24;
}

/** A coordinate in 1/256 m, clamped to `bits` signed bits. NaN becomes 0. */
function posSteps(v: number, bits: number): number {
  const max = 2 ** (bits - 1) - 1;
  const q = Math.round(v * POS_STEPS);
  return q > max ? max : q < -max - 1 ? -max - 1 : q | 0;
}

/** Rounded and clamped to 0..max. NaN becomes 0. */
function clampUint(v: number, max: number): number {
  const r = Math.round(v);
  return r > 0 ? Math.min(r, max) : 0;
}

/** viewTick in 256ths of a tick. Pass to `viewWhole` and `viewFraction`. */
function viewSteps(v: number): number {
  return Math.round(v * VIEW_STEPS);
}

/** The whole ticks of `viewSteps`, wrapped to u32. Non-finite becomes 0. */
function viewWhole(q: number): number {
  return Math.floor(q / VIEW_STEPS) >>> 0;
}

/** The fraction of `viewSteps`, 0..255. Non-finite becomes 0. */
function viewFraction(q: number): number {
  return q & (VIEW_STEPS - 1);
}

/** The move axis value the server decodes for `v`: −1..1 in 127 steps. */
export function quantizeMove(v: number): number {
  return moveSteps(v) / MOVE_STEPS;
}

/** The yaw the server decodes for `yaw`: wrapped to [−π, π) in 65,536 steps per turn. */
export function quantizeYaw(yaw: number): number {
  return yawSteps(yaw) * YAW_STEP;
}

/** The pitch the server decodes for `pitch`: clamped to ±1.5 rad in steps of 1/16384 rad. */
export function quantizePitch(pitch: number): number {
  return pitchSteps(pitch) / PITCH_STEPS;
}

/** The viewTick the server decodes for `tick`: a 256th of a tick, wrapped to [0, 2^32). */
export function quantizeViewTick(tick: number): number {
  const q = viewSteps(tick);
  return viewWhole(q) + viewFraction(q) / VIEW_STEPS;
}

/**
 * The sim's `Command`, structurally (shared cannot import the sim): seq u32; moveX, moveZ
 * −1..1; yaw, pitch radians; buttons `Btn` bits; viewTick the server time, in ticks and
 * fractional, at which the client was drawing the other players.
 */
export interface WireCommand {
  seq: number;
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  buttons: number;
  viewTick: number;
}

/**
 * Rounds every field of `cmd`, in place, to exactly what the server will decode from it, and
 * returns `cmd`. The client predicts with the result. Idempotent.
 */
export function quantizeCommand<T extends WireCommand>(cmd: T): T {
  cmd.seq = cmd.seq >>> 0;
  cmd.moveX = quantizeMove(cmd.moveX);
  cmd.moveZ = quantizeMove(cmd.moveZ);
  cmd.yaw = quantizeYaw(cmd.yaw);
  cmd.pitch = quantizePitch(cmd.pitch);
  cmd.buttons = cmd.buttons & 0xff;
  cmd.viewTick = quantizeViewTick(cmd.viewTick);
  return cmd;
}

// ---------------------------------------------------------------------------------------------
// Out-objects

/** Another player in a snapshot. */
export interface RemotePlayer {
  slot: number;
  /** Feet position, metres, in 1/256 m steps. */
  x: number;
  y: number;
  z: number;
  /** Radians: yaw in [−π, π), pitch within ±1.5. */
  yaw: number;
  pitch: number;
  crouch: boolean;
  ads: boolean;
  /** 0 primary, 1 sidearm. */
  weapon: number;
  /** False while eliminated and waiting to respawn. */
  inPlay: boolean;
  /** Attacks since the previous snapshot, 0..3 (saturating): attack effects to play. */
  attacks: number;
  reloading: boolean;
  /** Spawn protection is on. */
  protection: boolean;
}

/**
 * A snapshot event. Which fields mean something depends on `type`; the decoder resets the rest
 * (actor `NO_SLOT`, weapon `NO_WEAPON`, numbers 0, flags false).
 */
export interface NetEvent {
  type: EventType;
  /** The player it happened to: the one hit, eliminated, respawned, … */
  target: number;
  /** HIT, ELIMINATION: the attacker (credit), or `NO_SLOT` for the world or nobody. */
  actor: number;
  /** HIT: damage dealt, rounded, 0..255. */
  damage: number;
  /**
   * HIT: the world yaw, from the target, toward the damage source, in [−π, π) and 256 steps
   * per turn. The server computes it as `Math.atan2(-(src.x - target.x), -(src.z - target.z))`
   * (yaw 0 looks toward −z, positive turns left). Meaningless when `actor` is `NO_SLOT`.
   */
  dir: number;
  /** HIT, ELIMINATION: a head hit. */
  head: boolean;
  /** HIT: this hit eliminated the target. */
  lethal: boolean;
  /** ELIMINATION: why. */
  cause: ElimCause;
  /** ELIMINATION: 0 primary, 1 sidearm, or `NO_WEAPON`. */
  weapon: number;
  /** ARENA_EDGE: ticks left before an arena-edge elimination, 0..65535; 0 = back inside. */
  ticks: number;
}

/**
 * A snapshot for one client: the encoder's input and the decoder's out-object. Only the first
 * `playerCount` players and `eventCount` events count.
 */
export interface Snapshot {
  /** Server tick (u32). */
  tick: number;
  /** Seq of the last command applied for this client; 0 = none yet. */
  ack: number;
  /** Commands from this client queued on the server, 0..255. */
  queue: number;
  /** The own state jumped (respawn): snap to it instead of blending. */
  teleport: boolean;
  /** A tick since the last snapshot had no command from this client. */
  starved: boolean;
  /** Bytes of own state in `own`, 0..255; 0 = none. */
  ownLength: number;
  /** The own-state block (255 B capacity), laid out by the sim. */
  readonly own: Uint8Array<ArrayBuffer>;
  /** A view over `own` at byte offset 0, for `writePlayerState`/`readPlayerState`. */
  readonly ownView: DataView;
  playerCount: number;
  /** `MAX_PLAYERS` entries. */
  readonly players: readonly RemotePlayer[];
  eventCount: number;
  /** `MAX_EVENTS_PER_SNAPSHOT` entries. */
  readonly events: readonly NetEvent[];
}

/** A pong, decoded. */
export interface Pong {
  /** The ping's clientTime, echoed unchanged. */
  clientTime: number;
  /** The last tick the server stepped before replying (u32). */
  tick: number;
  /** The fraction of a tick that had passed since `tick`, 0..255/256. */
  phase: number;
}

/** What `decodeClientFrame` fills (on the server). */
export interface ClientFrame {
  /** `MsgType.CMD` or `MsgType.PING`. */
  type: number;
  /** CMD: commands decoded into `commands`, 1..8. */
  commandCount: number;
  /** `MAX_COMMANDS_PER_MESSAGE` entries. */
  readonly commands: readonly WireCommand[];
  /** PING: the client's time. */
  clientTime: number;
}

/** What `decodeServerFrame` fills (on the client). */
export interface ServerFrame {
  /** `MsgType.SNAP` or `MsgType.PONG`. */
  type: number;
  readonly snapshot: Snapshot;
  readonly pong: Pong;
}

export function createWireCommand(): WireCommand {
  return { seq: 0, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, viewTick: 0 };
}

/** `MAX_COMMANDS_PER_MESSAGE` zeroed commands, for `decodeCommands`. */
export function createCommandBatch(): WireCommand[] {
  return Array.from({ length: MAX_COMMANDS_PER_MESSAGE }, createWireCommand);
}

export function createRemotePlayer(): RemotePlayer {
  return {
    slot: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    crouch: false,
    ads: false,
    weapon: 0,
    inPlay: false,
    attacks: 0,
    reloading: false,
    protection: false,
  };
}

export function createNetEvent(): NetEvent {
  return {
    type: EventType.HIT,
    target: 0,
    actor: NO_SLOT,
    damage: 0,
    dir: 0,
    head: false,
    lethal: false,
    cause: ElimCause.ATTACK,
    weapon: NO_WEAPON,
    ticks: 0,
  };
}

export function createSnapshot(): Snapshot {
  const own = new Uint8Array(MAX_OWN_STATE_BYTES);
  return {
    tick: 0,
    ack: 0,
    queue: 0,
    teleport: false,
    starved: false,
    ownLength: 0,
    own,
    ownView: new DataView(own.buffer),
    playerCount: 0,
    players: Array.from({ length: MAX_PLAYERS }, createRemotePlayer),
    eventCount: 0,
    events: Array.from({ length: MAX_EVENTS_PER_SNAPSHOT }, createNetEvent),
  };
}

export function createPong(): Pong {
  return { clientTime: 0, tick: 0, phase: 0 };
}

export function createClientFrame(): ClientFrame {
  return { type: 0, commandCount: 0, commands: createCommandBatch(), clientTime: 0 };
}

export function createServerFrame(): ServerFrame {
  return { type: 0, snapshot: createSnapshot(), pong: createPong() };
}

// ---------------------------------------------------------------------------------------------
// Writer

/**
 * One connection's encode buffer. Every encoder writes from byte 0 and returns `output(length)`,
 * a view of the first `length` bytes that is cached per length, so encoding allocates nothing.
 *
 * The returned view aliases the buffer and is overwritten by the next encode: send it at once.
 * A browser `WebSocket.send` copies, so the client can reuse its writer immediately. Anything
 * that keeps the bytes must copy them first (`bytes.slice()`): Node's `ws` holds a reference while
 * the socket is congested or compressing, and so would a lag simulator's queue or a test log.
 */
export class Writer {
  /** The whole buffer. */
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** A view over `bytes`. */
  readonly view: DataView;
  private readonly outputs: (Uint8Array<ArrayBuffer> | undefined)[] = [];

  /** `capacity` is 128..65536 bytes; the default holds the largest snapshot. */
  constructor(capacity = MAX_SNAPSHOT_BYTES) {
    if (!Number.isInteger(capacity) || capacity < MIN_WRITER_BYTES || capacity > MAX_WRITER_BYTES) {
      throw new RangeError(
        `writer capacity must be ${MIN_WRITER_BYTES}..${MAX_WRITER_BYTES} bytes`,
      );
    }
    this.bytes = new Uint8Array(capacity);
    this.view = new DataView(this.bytes.buffer);
  }

  get capacity(): number {
    return this.bytes.length;
  }

  /** The first `length` bytes of the buffer, as a view cached per length. */
  output(length: number): Uint8Array<ArrayBuffer> {
    const cached = this.outputs[length];
    if (cached !== undefined) return cached;
    if (!Number.isInteger(length) || length < 0 || length > this.bytes.length) {
      throw new RangeError(`output length ${length} is outside the writer`);
    }
    const out = this.bytes.subarray(0, length);
    this.outputs[length] = out;
    return out;
  }
}

// ---------------------------------------------------------------------------------------------
// Decoding helpers

/**
 * What decoders accept: an `ArrayBuffer` (a browser socket's `binaryType = 'arraybuffer'`) or any
 * view (a Node `Buffer`).
 */
export type BinaryInput = ArrayBuffer | ArrayBufferView;

function toView(src: BinaryInput): DataView {
  if (src instanceof DataView) return src;
  try {
    return ArrayBuffer.isView(src)
      ? new DataView(src.buffer, src.byteOffset, src.byteLength)
      : new DataView(src);
  } catch {
    throw new CodecError('type', 'a binary frame must be an ArrayBuffer or a typed array');
  }
}

function truncated(what: string): never {
  throw new CodecError('truncated', `${what} is truncated`);
}

/** Bytes left over after a complete message: malformed (1002), not oversize (1009). */
function trailing(what: string): never {
  throw new CodecError('trailing', `${what} has trailing bytes`);
}

function invalid(what: string): never {
  throw new CodecError('value', what);
}

function expectType(v: DataView, type: number, what: string): void {
  if (v.byteLength < 1) truncated(what);
  if (v.getUint8(0) !== type) throw new CodecError('type', `not a ${what}`);
}

function expectLength(v: DataView, length: number, what: string): void {
  if (v.byteLength < length) truncated(what);
  if (v.byteLength > length) trailing(what);
}

/** The `MsgType` of a binary frame. Throws `CodecError` if it is empty or the type is unknown. */
export function messageType(src: BinaryInput): MsgType {
  const v = toView(src);
  if (v.byteLength < 1) truncated('frame');
  const type = v.getUint8(0);
  if (
    type !== MsgType.CMD &&
    type !== MsgType.PING &&
    type !== MsgType.SNAP &&
    type !== MsgType.PONG
  ) {
    throw new CodecError('type', `unknown message type ${type}`);
  }
  return type;
}

// ---------------------------------------------------------------------------------------------
// Commands

/**
 * Whether seq `a` comes after seq `b`: 1 to 2^31 − 1 ahead of it, counting modulo 2^32, so the
 * order holds across the u32 wrap. The server accepts a command only if its seq is after the
 * last one it accepted.
 */
export function seqAfter(a: number, b: number): boolean {
  return ((a - b) | 0) > 0;
}

/** Writes a command message's header: `count` commands, the first with seq `first`. */
function writeCommandHeader(v: DataView, count: number, first: number): void {
  v.setUint8(0, MsgType.CMD);
  v.setUint8(1, count);
  v.setUint32(2, first, true);
}

/** Writes one command's 12 bytes at `o`, quantised as by `quantizeCommand`. */
function writeCommand(v: DataView, o: number, c: WireCommand): void {
  const view = viewSteps(c.viewTick);
  v.setInt8(o, moveSteps(c.moveX));
  v.setInt8(o + 1, moveSteps(c.moveZ));
  v.setInt16(o + 2, yawSteps(c.yaw), true);
  v.setInt16(o + 4, pitchSteps(c.pitch), true);
  v.setUint8(o + 6, c.buttons & 0xff);
  v.setUint32(o + 7, viewWhole(view), true);
  v.setUint8(o + 11, viewFraction(view));
}

/**
 * Encodes `cmds[0..count)` as one message. Their seqs must be consecutive (mod 2^32), and
 * `count` 1..8. Values are quantised as by `quantizeCommand`; the commands are not modified.
 */
export function encodeCommands(
  w: Writer,
  cmds: readonly WireCommand[],
  count = cmds.length,
): Uint8Array<ArrayBuffer> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_COMMANDS_PER_MESSAGE) {
    throw new RangeError(`a command message carries 1..${MAX_COMMANDS_PER_MESSAGE} commands`);
  }
  if (count > cmds.length) throw new RangeError('count is larger than the command list');
  const v = w.view;
  const first = (cmds[0] as WireCommand).seq >>> 0;
  writeCommandHeader(v, count, first);
  for (let i = 0; i < count; i++) {
    const c = cmds[i] as WireCommand;
    if (c.seq >>> 0 !== (first + i) >>> 0) {
      throw new RangeError('commands in one message need consecutive seqs');
    }
    writeCommand(v, COMMAND_HEADER_BYTES + i * COMMAND_BYTES, c);
  }
  return w.output(COMMAND_HEADER_BYTES + count * COMMAND_BYTES);
}

/** Encodes one command as a message of its own (18 B). */
export function encodeCommand(w: Writer, cmd: WireCommand): Uint8Array<ArrayBuffer> {
  writeCommandHeader(w.view, 1, cmd.seq >>> 0);
  writeCommand(w.view, COMMAND_HEADER_BYTES, cmd);
  return w.output(COMMAND_HEADER_BYTES + COMMAND_BYTES);
}

function readCommands(v: DataView, out: readonly WireCommand[]): number {
  const n = v.byteLength;
  expectType(v, MsgType.CMD, 'command message');
  if (n < COMMAND_HEADER_BYTES) truncated('command message');
  const count = v.getUint8(1);
  if (count < 1 || count > MAX_COMMANDS_PER_MESSAGE) {
    invalid(`command count ${count} is not 1..${MAX_COMMANDS_PER_MESSAGE}`);
  }
  expectLength(v, COMMAND_HEADER_BYTES + count * COMMAND_BYTES, 'command message');
  if (out.length < count) throw new RangeError(`out needs ${MAX_COMMANDS_PER_MESSAGE} commands`);
  // Validate everything before touching `out`, so a bad message leaves it as it was.
  for (let i = 0; i < count; i++) {
    const o = COMMAND_HEADER_BYTES + i * COMMAND_BYTES;
    if (v.getInt8(o) === -128 || v.getInt8(o + 1) === -128) invalid('move axis is -128');
    const pitch = v.getInt16(o + 4, true);
    if (pitch > PITCH_MAX_STEPS || pitch < -PITCH_MAX_STEPS) invalid('pitch is beyond 1.5 rad');
  }
  const first = v.getUint32(2, true);
  for (let i = 0; i < count; i++) {
    const o = COMMAND_HEADER_BYTES + i * COMMAND_BYTES;
    const c = out[i] as WireCommand;
    c.seq = (first + i) >>> 0;
    c.moveX = v.getInt8(o) / MOVE_STEPS;
    c.moveZ = v.getInt8(o + 1) / MOVE_STEPS;
    c.yaw = v.getInt16(o + 2, true) * YAW_STEP;
    c.pitch = v.getInt16(o + 4, true) / PITCH_STEPS;
    c.buttons = v.getUint8(o + 6);
    c.viewTick = v.getUint32(o + 7, true) + v.getUint8(o + 11) / VIEW_STEPS;
  }
  return count;
}

/**
 * Decodes a command message into `out[0..n)` and returns n (1..8). `out` needs
 * `MAX_COMMANDS_PER_MESSAGE` entries (`createCommandBatch()`); on error it is left untouched.
 */
export function decodeCommands(src: BinaryInput, out: readonly WireCommand[]): number {
  return readCommands(toView(src), out);
}

// ---------------------------------------------------------------------------------------------
// Ping and pong

/** Encodes a ping carrying `clientTime` (any finite number, typically milliseconds). */
export function encodePing(w: Writer, clientTime: number): Uint8Array<ArrayBuffer> {
  if (!Number.isFinite(clientTime)) throw new RangeError('clientTime must be finite');
  const v = w.view;
  v.setUint8(0, MsgType.PING);
  v.setFloat64(1, clientTime, true);
  return w.output(PING_BYTES);
}

function readPing(v: DataView): number {
  expectType(v, MsgType.PING, 'ping');
  expectLength(v, PING_BYTES, 'ping');
  const time = v.getFloat64(1, true);
  if (!Number.isFinite(time)) invalid('ping time is not finite');
  return time;
}

/** Decodes a ping and returns its clientTime. */
export function decodePing(src: BinaryInput): number {
  return readPing(toView(src));
}

/**
 * Encodes a pong: `clientTime` from the ping, `tick` the last tick stepped, `phase` the fraction
 * of a tick that has passed since (0..1, clamped).
 */
export function encodePong(
  w: Writer,
  clientTime: number,
  tick: number,
  phase: number,
): Uint8Array<ArrayBuffer> {
  if (!Number.isFinite(clientTime)) throw new RangeError('clientTime must be finite');
  const v = w.view;
  const q = Math.floor(phase * 256);
  v.setUint8(0, MsgType.PONG);
  v.setFloat64(1, clientTime, true);
  v.setUint32(9, tick >>> 0, true);
  v.setUint8(13, q > 0 ? Math.min(q, 255) : 0);
  return w.output(PONG_BYTES);
}

function readPong(v: DataView, out: Pong): void {
  expectType(v, MsgType.PONG, 'pong');
  expectLength(v, PONG_BYTES, 'pong');
  const time = v.getFloat64(1, true);
  if (!Number.isFinite(time)) invalid('pong time is not finite');
  out.clientTime = time;
  out.tick = v.getUint32(9, true);
  out.phase = v.getUint8(13) / 256;
}

/** Decodes a pong into `out` and returns it. */
export function decodePong(src: BinaryInput, out: Pong): Pong {
  readPong(toView(src), out);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Snapshots

function slotByte(slot: number, what: string): number {
  if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_PLAYERS) {
    throw new RangeError(`${what} ${slot} is not a slot`);
  }
  return slot;
}

function actorByte(actor: number): number {
  return actor === NO_SLOT ? NO_SLOT : slotByte(actor, 'event actor');
}

function writeEvent(v: DataView, o: number, e: NetEvent): number {
  const type = e.type;
  v.setUint8(o, type);
  v.setUint8(o + 1, slotByte(e.target, 'event target'));
  switch (type) {
    case EventType.HIT:
      v.setUint8(o + 2, actorByte(e.actor));
      v.setUint8(o + 3, clampUint(e.damage, 255));
      v.setInt8(o + 4, dirSteps(e.dir));
      v.setUint8(o + 5, (e.head ? EV_HEAD : 0) | (e.lethal ? EV_LETHAL : 0));
      return o + 6;
    case EventType.ELIMINATION: {
      const cause = e.cause;
      const weapon = e.weapon;
      if (!Number.isInteger(cause) || cause < ElimCause.ATTACK || cause > ElimCause.OTHER) {
        throw new RangeError(`elimination cause ${cause} is unknown`);
      }
      if (weapon !== 0 && weapon !== 1 && weapon !== NO_WEAPON) {
        throw new RangeError(`elimination weapon ${weapon} is not 0, 1 or NO_WEAPON`);
      }
      v.setUint8(o + 2, actorByte(e.actor));
      v.setUint8(o + 3, cause);
      v.setUint8(o + 4, weapon);
      v.setUint8(o + 5, e.head ? EV_HEAD : 0);
      return o + 6;
    }
    case EventType.RESPAWN:
    case EventType.PROTECTION_END:
      return o + 2;
    case EventType.ARENA_EDGE:
      v.setUint16(o + 2, clampUint(e.ticks, 0xffff), true);
      return o + 4;
    default:
      throw new RangeError(`event type ${type} is unknown`);
  }
}

/**
 * Encodes `s` for one client. The server fills it per recipient: the header, the own state (write
 * the sim's block into `s.ownView` at offset 0 and set `s.ownLength`), the other players in
 * increasing slot order, and the events since that client's last snapshot (at most 64; carry
 * any excess over). Continuous values are clamped; impossible ones (a bad slot, weapon, cause or
 * event type, counts over the limits) throw `RangeError`.
 */
export function encodeSnapshot(w: Writer, s: Snapshot): Uint8Array<ArrayBuffer> {
  const ownLength = s.ownLength;
  const playerCount = s.playerCount;
  const eventCount = s.eventCount;
  if (!Number.isInteger(ownLength) || ownLength < 0 || ownLength > MAX_OWN_STATE_BYTES) {
    throw new RangeError(`ownLength ${ownLength} is not 0..${MAX_OWN_STATE_BYTES}`);
  }
  if (!Number.isInteger(playerCount) || playerCount < 0 || playerCount > MAX_PLAYERS) {
    throw new RangeError(`playerCount ${playerCount} is not 0..${MAX_PLAYERS}`);
  }
  if (!Number.isInteger(eventCount) || eventCount < 0 || eventCount > MAX_EVENTS_PER_SNAPSHOT) {
    throw new RangeError(`eventCount ${eventCount} is not 0..${MAX_EVENTS_PER_SNAPSHOT}`);
  }
  let size = SNAPSHOT_HEADER_BYTES + 3 + ownLength + playerCount * REMOTE_PLAYER_BYTES;
  for (let i = 0; i < eventCount; i++) {
    const bytes = eventBytes((s.events[i] as NetEvent).type);
    if (bytes === 0) throw new RangeError(`event ${i} has an unknown type`);
    size += bytes;
  }
  if (size > w.capacity) {
    throw new RangeError(`the snapshot needs ${size} bytes; the writer holds ${w.capacity}`);
  }

  const v = w.view;
  const b = w.bytes;
  v.setUint8(0, MsgType.SNAP);
  v.setUint32(1, s.tick >>> 0, true);
  v.setUint32(5, s.ack >>> 0, true);
  v.setUint8(9, clampUint(s.queue, 255));
  v.setUint8(10, (s.teleport ? SNAP_TELEPORT : 0) | (s.starved ? SNAP_STARVED : 0));
  v.setUint8(11, ownLength);
  let o = SNAPSHOT_HEADER_BYTES + 1;
  const own = s.own;
  for (let i = 0; i < ownLength; i++) b[o + i] = own[i] as number;
  o += ownLength;

  v.setUint8(o, playerCount);
  o += 1;
  let last = -1;
  for (let i = 0; i < playerCount; i++) {
    const p = s.players[i] as RemotePlayer;
    const slot = slotByte(p.slot, 'player slot');
    if (slot <= last) throw new RangeError('players must be in increasing slot order');
    last = slot;
    if (p.weapon !== 0 && p.weapon !== 1) {
      throw new RangeError(`player weapon ${p.weapon} is not 0 or 1`);
    }
    const x = posSteps(p.x, 24);
    const z = posSteps(p.z, 24);
    const attacks = clampUint(p.attacks, 3);
    v.setUint8(o, slot);
    v.setUint16(o + 1, x & 0xffff, true);
    v.setInt8(o + 3, x >> 16);
    v.setUint16(o + 4, z & 0xffff, true);
    v.setInt8(o + 6, z >> 16);
    v.setInt16(o + 7, posSteps(p.y, 16), true);
    v.setInt16(o + 9, yawSteps(p.yaw), true);
    v.setInt8(o + 11, remotePitchSteps(p.pitch));
    v.setUint8(
      o + 12,
      (p.crouch ? ST_CROUCH : 0) |
        (p.ads ? ST_ADS : 0) |
        (p.weapon === 1 ? ST_SIDEARM : 0) |
        (p.inPlay ? ST_IN_PLAY : 0) |
        (attacks << ST_ATTACKS_SHIFT) |
        (p.reloading ? ST_RELOADING : 0) |
        (p.protection ? ST_PROTECTION : 0),
    );
    o += REMOTE_PLAYER_BYTES;
  }

  v.setUint8(o, eventCount);
  o += 1;
  for (let i = 0; i < eventCount; i++) o = writeEvent(v, o, s.events[i] as NetEvent);
  return w.output(o);
}

function readEvent(v: DataView, o: number, e: NetEvent): number {
  const n = v.byteLength;
  if (n < o + 2) truncated('snapshot');
  const type = v.getUint8(o);
  const size = eventBytes(type);
  if (size === 0) invalid(`event type ${type} is unknown`);
  if (n < o + size) truncated('snapshot');
  const target = v.getUint8(o + 1);
  if (target >= MAX_PLAYERS) invalid('event target is not a slot');
  let actor = NO_SLOT;
  let flags = 0;
  if (type === EventType.HIT || type === EventType.ELIMINATION) {
    actor = v.getUint8(o + 2);
    flags = v.getUint8(o + 5);
    if (actor >= MAX_PLAYERS && actor !== NO_SLOT) invalid('event actor is not a slot');
  }
  e.type = type as EventType;
  e.target = target;
  e.actor = actor;
  e.damage = 0;
  e.dir = 0;
  e.head = false;
  e.lethal = false;
  e.cause = ElimCause.ATTACK;
  e.weapon = NO_WEAPON;
  e.ticks = 0;
  switch (type) {
    case EventType.HIT:
      if ((flags & ~(EV_HEAD | EV_LETHAL)) !== 0) invalid('hit event has unknown flags');
      e.damage = v.getUint8(o + 3);
      e.dir = v.getInt8(o + 4) * DIR_STEP;
      e.head = (flags & EV_HEAD) !== 0;
      e.lethal = (flags & EV_LETHAL) !== 0;
      break;
    case EventType.ELIMINATION: {
      const cause = v.getUint8(o + 3);
      const weapon = v.getUint8(o + 4);
      if (cause > ElimCause.OTHER) invalid(`elimination cause ${cause} is unknown`);
      if (weapon > 1 && weapon !== NO_WEAPON) invalid(`elimination weapon ${weapon} is unknown`);
      if ((flags & ~EV_HEAD) !== 0) invalid('elimination event has unknown flags');
      e.cause = cause as ElimCause;
      e.weapon = weapon;
      e.head = flags !== 0;
      break;
    }
    case EventType.ARENA_EDGE:
      e.ticks = v.getUint16(o + 2, true);
      break;
    default:
      break;
  }
  return o + size;
}

function readSnapshot(v: DataView, out: Snapshot): void {
  const n = v.byteLength;
  expectType(v, MsgType.SNAP, 'snapshot');
  if (n > MAX_SNAPSHOT_BYTES)
    throw new CodecError('length', `snapshot over ${MAX_SNAPSHOT_BYTES} B`);
  if (n < SNAPSHOT_HEADER_BYTES + 3) truncated('snapshot');
  const flags = v.getUint8(10);
  if ((flags & ~SNAP_FLAGS) !== 0) invalid('snapshot has unknown flags');
  out.tick = v.getUint32(1, true);
  out.ack = v.getUint32(5, true);
  out.queue = v.getUint8(9);
  out.teleport = (flags & SNAP_TELEPORT) !== 0;
  out.starved = (flags & SNAP_STARVED) !== 0;

  const ownLength = v.getUint8(SNAPSHOT_HEADER_BYTES);
  let o = SNAPSHOT_HEADER_BYTES + 1;
  if (n < o + ownLength + 2) truncated('snapshot');
  const own = out.own;
  for (let i = 0; i < ownLength; i++) own[i] = v.getUint8(o + i);
  out.ownLength = ownLength;
  o += ownLength;

  const playerCount = v.getUint8(o);
  o += 1;
  if (playerCount > MAX_PLAYERS) invalid(`player count ${playerCount} is over ${MAX_PLAYERS}`);
  if (n < o + playerCount * REMOTE_PLAYER_BYTES + 1) truncated('snapshot');
  let last = -1;
  for (let i = 0; i < playerCount; i++) {
    const slot = v.getUint8(o);
    if (slot >= MAX_PLAYERS || slot <= last) invalid('player slots must increase within 0..15');
    last = slot;
    const pitch = v.getInt8(o + 11);
    if (pitch === -128) invalid('player pitch is -128');
    const state = v.getUint8(o + 12);
    const p = out.players[i] as RemotePlayer;
    p.slot = slot;
    p.x = (v.getUint16(o + 1, true) | (v.getInt8(o + 3) << 16)) / POS_STEPS;
    p.z = (v.getUint16(o + 4, true) | (v.getInt8(o + 6) << 16)) / POS_STEPS;
    p.y = v.getInt16(o + 7, true) / POS_STEPS;
    p.yaw = v.getInt16(o + 9, true) * YAW_STEP;
    p.pitch = pitch * REMOTE_PITCH_STEP;
    p.crouch = (state & ST_CROUCH) !== 0;
    p.ads = (state & ST_ADS) !== 0;
    p.weapon = (state & ST_SIDEARM) !== 0 ? 1 : 0;
    p.inPlay = (state & ST_IN_PLAY) !== 0;
    p.attacks = (state >> ST_ATTACKS_SHIFT) & 3;
    p.reloading = (state & ST_RELOADING) !== 0;
    p.protection = (state & ST_PROTECTION) !== 0;
    o += REMOTE_PLAYER_BYTES;
  }
  out.playerCount = playerCount;

  const eventCount = v.getUint8(o);
  o += 1;
  if (eventCount > MAX_EVENTS_PER_SNAPSHOT) {
    invalid(`event count ${eventCount} is over ${MAX_EVENTS_PER_SNAPSHOT}`);
  }
  for (let i = 0; i < eventCount; i++) o = readEvent(v, o, out.events[i] as NetEvent);
  out.eventCount = eventCount;
  if (o !== n) trailing('snapshot');
}

/**
 * Decodes a snapshot into `out` (`createSnapshot()`) and returns it. On error `out` may be
 * partly overwritten: discard it.
 */
export function decodeSnapshot(src: BinaryInput, out: Snapshot): Snapshot {
  readSnapshot(toView(src), out);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Frames

/**
 * Decodes any binary frame a client may send (command message or ping) into `out` and returns
 * its type. Anything else, including frames over `MAX_CLIENT_BINARY_BYTES`, throws `CodecError`.
 */
export function decodeClientFrame(src: BinaryInput, out: ClientFrame): number {
  const v = toView(src);
  if (v.byteLength < 1) truncated('frame');
  if (v.byteLength > MAX_CLIENT_BINARY_BYTES) {
    throw new CodecError('length', `binary frame over ${MAX_CLIENT_BINARY_BYTES} B`);
  }
  const type = v.getUint8(0);
  if (type === MsgType.CMD) {
    out.commandCount = readCommands(v, out.commands);
  } else if (type === MsgType.PING) {
    out.clientTime = readPing(v);
  } else {
    throw new CodecError('type', `message type ${type} is not a client message`);
  }
  out.type = type;
  return type;
}

/**
 * Decodes any binary frame the server may send (snapshot or pong) into `out` and returns its
 * type. To decode snapshots into pooled objects instead, switch on `messageType` and call
 * `decodeSnapshot`/`decodePong` directly.
 */
export function decodeServerFrame(src: BinaryInput, out: ServerFrame): number {
  const v = toView(src);
  if (v.byteLength < 1) truncated('frame');
  const type = v.getUint8(0);
  if (type === MsgType.SNAP) {
    readSnapshot(v, out.snapshot);
  } else if (type === MsgType.PONG) {
    readPong(v, out.pong);
  } else {
    throw new CodecError('type', `message type ${type} is not a server message`);
  }
  out.type = type;
  return type;
}
